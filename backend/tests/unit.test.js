import { test } from "node:test"
import assert from "node:assert/strict"
import { trimHistory, MAX_CHARS, MAX_MESSAGES } from "../services/agent/utils/history.js"
import { createSseParser } from "../../frontend/vite-project/src/features/sseParser.js"

test("history is limited by count and size, keeping the newest", () => {
    const many = Array.from({ length: 50 }, (_, i) => ({ role: "user", content: String(i) }))
    assert.equal(trimHistory(many).length, MAX_MESSAGES)
    assert.equal(trimHistory(many).at(-1).content, "49")
    const big = ["a", "b", "c"].map((c) => ({ role: "user", content: c.repeat(MAX_CHARS / 2) }))
    assert.deepEqual(trimHistory(big).map((m) => m.content[0]), ["b", "c"])
})

test("generated projects are summarised so they do not push out the conversation", () => {
    const [first, second] = trimHistory([
        { role: "user", content: "build it" },
        { role: "assistant", content: "x".repeat(100000), artifacts: [{ files: [{ name: "index.html" }] }] }
    ])
    assert.equal(first.content, "build it")
    assert.match(second.content, /index\.html/)
})

test("the browser parser handles events split across network chunks", () => {
    const seen = []
    const feed = createSseParser((event, data) => seen.push([event, data.text]))
    const stream = 'event: token\ndata: {"text":"a\\n\\nb"}\n\nevent: token\ndata: {"text":"c"}\n\n'
    for (const char of stream) feed(char)
    assert.deepEqual(seen, [["token", "a\n\nb"], ["token", "c"]])
})
