import express from "express"
import proxy from "express-http-proxy"
import cors from "cors"
import cookieParser from "cookie-parser"
import morgan from "morgan"
import protect from "./middleware/auth.middleware.js"
import { getCurrentUser } from "./controllers/user.controller.js"
import { proxyWithHeader } from "./utils/proxyWithHeader.js"
import { streamProxy } from "./utils/streamProxy.js"

if (!process.env.INTERNAL_SECRET) throw new Error("INTERNAL_SECRET is required")

const app = express()

app.use(cors({ origin: process.env.FRONTEND_URL, credentials: true }))
app.use(cookieParser())
if (process.env.NODE_ENV !== "test") app.use(morgan("dev"))

app.use("/api/auth", proxy(process.env.AUTH_SERVICE))
// Only the agent service may write messages.
app.use("/api/chat/save-message", (req, res) => res.status(404).json({ message: "not found" }))
app.use("/api/chat", protect, proxyWithHeader(process.env.CHAT_SERVICE))
app.use("/api/agent", protect, streamProxy(process.env.AGENT_SERVICE))
app.get("/api/me", protect, getCurrentUser)
app.get("/", (req, res) => res.json({ message: "hello from gateway" }))

export default app
