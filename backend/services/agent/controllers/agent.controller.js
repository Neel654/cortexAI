import { graph } from "../graph/graph.js"
import { loadHistory, saveMessage } from "../utils/chatClient.js"
import { trimHistory, latestProject } from "../utils/history.js"

const MAX_PROMPT = 8000

export const agent = async (req, res) => {
    const { prompt, conversationId, agent } = req.body ?? {}
    if (typeof prompt !== "string" || !prompt.trim() || prompt.length > MAX_PROMPT || typeof conversationId !== "string") {
        return res.status(400).json({ message: "prompt and conversationId are required" })
    }

    let stored
    try {
        // Also the ownership check, before any model is called. Loaded before the new
        // prompt is saved, so the model sees the prompt exactly once.
        stored = await loadHistory(req.userId, conversationId)
        await saveMessage(req.userId, { conversationId, role: "user", content: prompt })
    } catch (error) {
        if (error.response?.status === 404) return res.status(404).json({ message: "conversation not found" })
        console.error("chat service failed:", error.message)
        return res.status(502).json({ message: "chat service unavailable" })
    }

    res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no"
    })
    res.flushHeaders()
    const send = (event, data) => {
        if (!res.writableEnded && !res.destroyed) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    }
    const abort = new AbortController()
    res.on("close", () => { if (!res.writableEnded) abort.abort() })

    try {
        const result = await graph.invoke(
            { prompt, conversationId, agent, history: trimHistory(stored), project: latestProject(stored) },
            { configurable: { send, signal: abort.signal } })
        if (abort.signal.aborted) return
        const reply = {
            content: result.aiResponse,
            images: result.images || [],
            artifacts: result.artifacts || []
        }
        await saveMessage(req.userId, { conversationId, role: "assistant", ...reply })
        send("done", { answer: reply.content, images: reply.images, artifacts: reply.artifacts })
    } catch (error) {
        if (!abort.signal.aborted) {
            console.error("generation failed:", error.message)
            send("error", { message: "Failed to generate a response. Please try again." })
        }
    } finally {
        res.end()
    }
}
