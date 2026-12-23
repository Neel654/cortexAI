import { ChatGroq } from "@langchain/groq"
import { ChatOpenRouter } from "@langchain/openrouter"

const factories = {
    groq: () => new ChatGroq({ apiKey: process.env.GROQ_API_KEY, model: "openai/gpt-oss-120b" }),
    openrouter: () => new ChatOpenRouter({ model: "deepseek/deepseek-chat", temperature: 0, maxTokens: 8000 })
}
const cache = {}
let override = null

// Tests replace the models; production code never calls this.
export const setModelForTests = (fn) => { override = fn }

// Built on first use, so a missing key fails one request instead of the whole service.
export const getModel = (purpose) => {
    if (override) return override(purpose)
    const provider = purpose === "coding" ? "openrouter" : "groq"
    return cache[provider] ??= factories[provider]()
}
