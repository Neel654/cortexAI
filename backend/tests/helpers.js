// Starts the real gateway, chat and agent apps on random ports against real MongoDB and Redis.
// Only the LLMs and web search are faked. Firebase login is bypassed by writing sessions to Redis.
import { randomUUID } from "node:crypto"

export const MONGO = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017"

const listen = (app) => new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server))
})
const url = (server) => `http://127.0.0.1:${server.address().port}`

export const startStack = async () => {
    Object.assign(process.env, {
        NODE_ENV: "test",
        INTERNAL_SECRET: "test-secret",
        REDIS_URL: process.env.TEST_REDIS_URL || "redis://127.0.0.1:6379",
        MONGODB_URI: `${MONGO}/cortex_test_${randomUUID().slice(0, 8)}`
    })
    const chatDb = await import("../services/chat/config/db.js")
    await chatDb.default()
    const chat = await listen((await import("../services/chat/app.js")).default)
    process.env.CHAT_SERVICE = url(chat)
    const agent = await listen((await import("../services/agent/app.js")).default)
    process.env.AGENT_SERVICE = url(agent)
    process.env.AUTH_SERVICE = "http://127.0.0.1:9" // not used by these tests
    const gateway = await listen((await import("../gateway/app.js")).default)
    const redis = (await import("../shared/redis/redis.js")).default
    const { default: mongoose } = await import("../services/chat/node_modules/mongoose/index.js")

    const base = url(gateway)
    const login = async () => {
        const session = randomUUID()
        const userId = randomUUID()
        await redis.set(`session-${session}`, JSON.stringify({ userId }), "EX", 300)
        const request = (path, body, headers = {}) => fetch(base + path, {
            method: body === undefined ? "GET" : "POST",
            headers: { cookie: `session=${session}`, "content-type": "application/json", ...headers },
            body: body === undefined ? undefined : JSON.stringify(body)
        })
        return { userId, request }
    }

    const stop = async () => {
        for (const server of [gateway, agent, chat]) {
            server.closeAllConnections()
            server.close()
        }
        await mongoose.connection.dropDatabase()
        await chatDb.disconnectDb()
        redis.disconnect()
    }
    return { base, chatUrl: url(chat), agentUrl: url(agent), login, stop }
}

// A fake model: replies come from a function of the messages it was given.
export const fakeModels = async (reply) => {
    const calls = []
    const { setModelForTests } = await import("../services/agent/config/llmModels.js")
    setModelForTests((purpose) => ({
        invoke: async (input) => {
            calls.push({ purpose, input })
            return { content: await reply(purpose, input) }
        },
        stream: async (input) => {
            calls.push({ purpose, input })
            const text = await reply(purpose, input)
            return (async function* () {
                for (const piece of text.match(/[\s\S]{1,4}/g) ?? []) yield { content: piece }
            })()
        }
    }))
    return calls
}

export const readEvents = async (response) => (await response.text()).split("\n\n").filter(Boolean).map((block) => ({
    event: /^event: (.*)$/m.exec(block)[1],
    data: JSON.parse(/^data: (.*)$/m.exec(block)[1])
}))
