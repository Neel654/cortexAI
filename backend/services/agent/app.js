import express from "express"
import router from "./routes/agent.route.js"

if (!process.env.INTERNAL_SECRET) throw new Error("INTERNAL_SECRET is required")

const app = express()
app.use(express.json({ limit: "64kb" }))
app.get("/", (req, res) => res.json({ message: "hello from agent" }))
app.use("/", router)

export default app
