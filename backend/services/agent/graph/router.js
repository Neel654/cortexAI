import { getModel } from "../config/llmModels.js"
import { complete } from "../utils/llm.js"
import { transcript } from "../utils/history.js"

export const AGENTS = ["chat", "search", "coding", "vision"]

// Anything unrecognised (including removed agents) falls back to chat.
export const normaliseAgent = (value) => {
    const name = String(value || "").toLowerCase().replace(/[^a-z]/g, "")
    if (name === "image") return "vision"
    return AGENTS.includes(name) ? name : "chat"
}

export const router = async (state, config) => {
    if (state.agent && state.agent !== "auto") return { agent: normaliseAgent(state.agent) }

    const answer = await complete(getModel("router"), `You are an agent router.

chat: general conversation, explanations, learning, questions.
search: current events, latest information, news, internet lookup.
coding: generate, change or debug code, build projects, architecture, API design.
vision: generate or create an image.

Use the recent conversation to interpret follow-ups.${state.project ? "\nA code project already exists; requests to change it are coding." : ""}
Return ONLY one word: chat, search, coding or vision.

Recent conversation:
${transcript(state.history)}

User query:
${state.prompt}`, config)

    return { agent: normaliseAgent(answer) }
}
