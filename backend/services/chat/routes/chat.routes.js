import express from "express"
import { createConversation, getConversation, updateConversation, saveMessage, getMessages } from "../controllers/chat.controller.js"
import { requireIdentity } from "../../../shared/internalAuth.js"

const router=express.Router()
router.use(requireIdentity)

router.post("/create-conversation", createConversation)
router.get("/get-conversation", getConversation)
router.post("/update-conversation", updateConversation)
router.post("/save-message",saveMessage)
router.get("/get-messages/:conversationId",getMessages)

export default router
