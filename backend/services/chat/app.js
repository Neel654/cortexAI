import express from "express"
import router from "./routes/chat.routes.js"

const app = express()
app.use(express.json({ limit: "1mb" }))
app.get("/", (req, res) => res.json({ message: "hello from chat" }))
app.use("/", router)

export default app
