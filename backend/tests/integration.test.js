import { test, describe, before, after, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { startStack, fakeModels, readEvents } from "./helpers.js"

let stack, alice, bob

before(async () => {
    stack = await startStack()
    alice = await stack.login()
    bob = await stack.login()
})
after(() => stack.stop())

const newChat = async (user) => (await (await user.request("/api/chat/create-conversation", {})).json())._id
const messages = async (user, id) => (await user.request(`/api/chat/get-messages/${id}`)).json()
const ask = (user, conversationId, prompt, agent = "chat") =>
    user.request("/api/agent/chat", { conversationId, prompt, agent })
const textsSentTo = (call) => call.input.map((m) => m.content)

describe("authorization", () => {
    let id, calls
    before(async () => {
        calls = await fakeModels(() => "secret answer")
        id = await newChat(alice)
        await (await ask(alice, id, "alice secret")).text()
    })

    test("another user cannot read, rename or post to a conversation", async () => {
        const before = calls.length
        assert.equal((await bob.request(`/api/chat/get-messages/${id}`)).status, 404)
        assert.equal((await bob.request("/api/chat/update-conversation", { id, title: "mine" })).status, 404)
        assert.equal((await ask(bob, id, "what did alice say?")).status, 404)
        assert.equal(calls.length, before, "no model may be called for someone else's chat")
        assert.equal((await messages(alice, id)).length, 2)
        const list = await (await bob.request("/api/chat/get-conversation")).json()
        assert.deepEqual(list, [])
        const [mine] = await (await alice.request("/api/chat/get-conversation")).json()
        assert.notEqual(mine.title, "mine")
    })

    test("a client-supplied user id is ignored", async () => {
        const res = await bob.request(`/api/chat/get-messages/${id}`, undefined, { "x-user-id": alice.userId })
        assert.equal(res.status, 404)
        const created = await (await bob.request("/api/chat/create-conversation", { userId: alice.userId },
            { "x-user-id": alice.userId })).json()
        assert.equal(created.userId, bob.userId)
    })

    test("services reject calls without the internal secret", async () => {
        const headers = { "x-user-id": alice.userId, "content-type": "application/json" }
        assert.equal((await fetch(`${stack.chatUrl}/get-messages/${id}`, { headers })).status, 401)
        assert.equal((await fetch(`${stack.agentUrl}/chat`, { method: "POST", headers, body: "{}" })).status, 401)
    })

    test("messages cannot be written through the gateway", async () => {
        for (const path of ["/api/chat/save-message", "/api/chat/Save-Message/", "/api/chat//save-message"]) {
            const res = await alice.request(path, { conversationId: id, role: "assistant", content: "forged" })
            assert.equal(res.status, 404, path)
        }
        assert.equal((await messages(alice, id)).length, 2)
    })

    test("no session means 401", async () => {
        assert.equal((await fetch(`${stack.base}/api/chat/get-conversation`)).status, 401)
    })

    test("malformed ids are a 404, not a crash", async () => {
        assert.equal((await alice.request("/api/chat/get-messages/not-an-id")).status, 404)
        assert.equal((await ask(alice, "../get-conversation", "hi")).status, 404)
    })
})

describe("history and streaming", () => {
    test("streams tokens, then saves each message once", async () => {
        await fakeModels(() => "Hello there, friend")
        const id = await newChat(alice)
        const res = await ask(alice, id, "hi")
        assert.match(res.headers.get("content-type"), /event-stream/)
        const events = await readEvents(res)
        const tokens = events.filter((e) => e.event === "token")
        assert.ok(tokens.length > 1)
        assert.equal(tokens.map((e) => e.data.text).join(""), "Hello there, friend")
        assert.equal(events.at(-1).event, "done")
        assert.deepEqual((await messages(alice, id)).map((m) => [m.role, m.content]),
            [["user", "hi"], ["assistant", "Hello there, friend"]])
    })

    test("the model sees earlier turns and the new prompt exactly once", async () => {
        const calls = await fakeModels(() => "ok")
        const id = await newChat(alice)
        await (await ask(alice, id, "first")).text()
        await (await ask(alice, id, "second")).text()
        assert.deepEqual(textsSentTo(calls.at(-1)).slice(1), ["first", "ok", "second"])
    })

    test("history sent to the model is capped", async () => {
        const calls = await fakeModels(() => "ok")
        const id = await newChat(alice)
        for (let i = 0; i < 13; i++) await (await ask(alice, id, `turn ${i}`)).text()
        const sent = textsSentTo(calls.at(-1))
        assert.equal(sent.length, 1 + 20 + 1) // system, history, prompt
        assert.equal(sent[1], "turn 2")
        assert.equal((await messages(alice, id)).length, 26, "everything is still stored")
    })

    test("tokens arrive before generation finishes, through the gateway", async () => {
        let finish
        const gate = new Promise((resolve) => { finish = resolve })
        const { setModelForTests } = await import("../services/agent/config/llmModels.js")
        setModelForTests(() => ({
            stream: async () => (async function* () {
                yield { content: "early" }
                await gate
                yield { content: " late" }
            })()
        }))
        const id = await newChat(alice)
        const reader = (await ask(alice, id, "go")).body.getReader()
        const first = new TextDecoder().decode((await reader.read()).value)
        assert.match(first, /early/)
        assert.doesNotMatch(first, /late/)
        finish()
        while (!(await reader.read()).done);
    })

    test("a model failure sends an error event and saves no reply", async () => {
        await fakeModels(() => { throw new Error("provider down: key=abc") })
        const id = await newChat(alice)
        const events = await readEvents(await ask(alice, id, "hi"))
        assert.equal(events.at(-1).event, "error")
        assert.doesNotMatch(events.at(-1).data.message, /abc/)
        assert.equal((await messages(alice, id)).length, 1)
    })

    test("empty prompts are rejected", async () => {
        const id = await newChat(alice)
        assert.equal((await ask(alice, id, "   ")).status, 400)
    })
})

describe("agent routing and coding follow-ups", () => {
    let id
    beforeEach(async () => { id = await newChat(alice) })

    const project = (color) => JSON.stringify({ files: [{ name: "style.css", content: `button{color:${color}}` }] })
    const purposes = (calls) => calls.map((c) => c.purpose)

    test("auto mode follows the router", async () => {
        const calls = await fakeModels((purpose) =>
            ({ router: "Coding.", intent: "CODE_EXPLANATION", coding: "explained" })[purpose])
        await (await ask(alice, id, "explain closures", "auto")).text()
        assert.deepEqual(purposes(calls), ["router", "intent", "coding"])
    })

    test("unknown or removed agents fall back to chat", async () => {
        const calls = await fakeModels(() => "plain")
        for (const agent of ["ppt", "pdf", "nonsense"]) await (await ask(alice, id, "x", agent)).text()
        assert.deepEqual(purposes(calls), ["chat", "chat", "chat"])
        await fakeModels((purpose) => purpose === "router" ? "banana" : "plain")
        const events = await readEvents(await ask(alice, id, "x", "auto"))
        assert.equal(events.at(-1).data.answer, "plain")
    })

    test("search results reach the chat model", async () => {
        const { setSearchForTests } = await import("../services/agent/config/tavily.js")
        setSearchForTests({ invoke: async () => ({ results: [{ content: "fresh fact" }], images: [] }) })
        const calls = await fakeModels(() => "summary")
        await (await ask(alice, id, "news?", "search")).text()
        assert.match(textsSentTo(calls.at(-1))[0], /fresh fact/)
    })

    test("a follow-up edits the existing project", async () => {
        let color = "red"
        const calls = await fakeModels((purpose) =>
            purpose === "intent" ? "CODE_GENERATION" : project(color))
        await (await ask(alice, id, "make a button", "coding")).text()
        color = "blue"
        const events = await readEvents(await ask(alice, id, "make it blue", "coding"))
        const sent = textsSentTo(calls.at(-1))
        assert.match(sent[0], /button\{color:red\}/, "current files are given to the model")
        assert.ok(sent.includes("make a button"), "conversation context is given to the model")
        assert.equal(events.at(-1).data.artifacts[0].files[0].content, "button{color:blue}")
        const saved = await messages(alice, id)
        assert.equal(saved.at(-1).artifacts[0].files[0].content, "button{color:blue}")
    })

    test("invalid project JSON gives a readable message", async () => {
        await fakeModels((purpose) => purpose === "intent" ? "CODE_GENERATION" : "{\"files\": [{")
        const events = await readEvents(await ask(alice, id, "make a site", "coding"))
        assert.match(events.at(-1).data.answer, /couldn't generate/)
    })
})
