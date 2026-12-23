const textOf = (content) => typeof content === "string"
    ? content
    : (content || []).map(part => part.text || "").join("")

export const complete = async (llm, input, config) =>
    textOf((await llm.invoke(input, { signal: config.configurable?.signal })).content).trim()

// Forwards each chunk to the client as it arrives and returns the whole answer.
export const streamText = async (llm, messages, config) => {
    const { send, signal } = config.configurable
    let full = ""
    for await (const chunk of await llm.stream(messages, { signal })) {
        const text = textOf(chunk.content)
        if (!text) continue
        full += text
        send("token", { text })
    }
    if (!full) throw new Error("model returned no text")
    return full
}
