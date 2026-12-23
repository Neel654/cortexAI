import { HumanMessage, AIMessage } from "@langchain/core/messages"

export const MAX_MESSAGES = 20
export const MAX_CHARS = 24000

// A generated project can be huge; in history it is summarised, and the files are passed separately.
const textFor = (m) => m.artifacts?.[0]?.files?.length
    ? `(generated a code project: ${m.artifacts[0].files.map(f => f.name).join(", ")})`
    : String(m.content || "")

// Newest messages that fit both limits, oldest first.
export const trimHistory = (messages) => {
    const kept = []
    let chars = 0
    for (const m of messages.slice(-MAX_MESSAGES).reverse()) {
        const content = textFor(m).slice(0, MAX_CHARS)
        if (chars + content.length > MAX_CHARS) break
        chars += content.length
        kept.unshift({ role: m.role, content })
    }
    return kept
}

export const toModelMessages = (history) => history.map(m =>
    m.role === "user" ? new HumanMessage(m.content) : new AIMessage(m.content))

export const latestProject = (messages) =>
    [...messages].reverse().find(m => m.artifacts?.[0]?.files?.length)?.artifacts[0]

export const transcript = (history, count = 4) => history.slice(-count)
    .map(m => `${m.role}: ${m.content.slice(0, 500)}`).join("\n")
