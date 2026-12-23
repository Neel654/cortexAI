import mongoose from "mongoose"
import Conversation from "../models/conversation.model.js"
import Message from "../models/message.model.js"

// "Not found" and "not yours" look identical, so IDs cannot be probed.
const ownedFilter = (id, userId) =>
    typeof id === "string" && mongoose.isValidObjectId(id) ? { _id: id, userId } : null

const notFound = (res) => res.status(404).json({ message: "conversation not found" })

const handle = (fn) => async (req, res) => {
    try {
        await fn(req, res)
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "chat service error" })
    }
}

export const createConversation = handle(async (req, res) => {
    res.json(await Conversation.create({ userId: req.userId }))
})

export const getConversation = handle(async (req, res) => {
    res.json(await Conversation.find({ userId: req.userId }).sort({ updatedAt: -1 }))
})

export const updateConversation = handle(async (req, res) => {
    const { id, title } = req.body ?? {}
    const filter = ownedFilter(id, req.userId)
    if (typeof title !== "string" || !title.trim()) return res.status(400).json({ message: "title required" })
    const conversation = filter && await Conversation.findOneAndUpdate(
        filter, { title: title.trim().slice(0, 100) }, { returnDocument: "after" })
    if (!conversation) return notFound(res)
    res.json(conversation)
})

export const saveMessage = handle(async (req, res) => {
    const { conversationId, role, content, images, artifacts } = req.body ?? {}
    const filter = ownedFilter(conversationId, req.userId)
    if (!filter) return notFound(res)
    // Touching updatedAt doubles as the ownership check and keeps recent chats first.
    const owned = await Conversation.findOneAndUpdate(filter, { updatedAt: new Date() })
    if (!owned) return notFound(res)
    res.json(await Message.create({ conversationId, role, content, images, artifacts }))
})

export const getMessages = handle(async (req, res) => {
    const filter = ownedFilter(req.params.conversationId, req.userId)
    if (!filter || !await Conversation.exists(filter)) return notFound(res)
    const limit = Math.max(0, Number.parseInt(req.query.limit, 10) || 0) // 0 = all
    const newest = await Message.find({ conversationId: req.params.conversationId })
        .sort({ createdAt: -1, _id: -1 }).limit(limit)
    res.json(newest.reverse())
})
