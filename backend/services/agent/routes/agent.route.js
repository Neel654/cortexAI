import express from "express"
import { agent } from "../controllers/agent.controller.js"
import { requireIdentity } from "../../../shared/internalAuth.js"

const router=express.Router()

router.post("/chat",requireIdentity,agent)

export default router
