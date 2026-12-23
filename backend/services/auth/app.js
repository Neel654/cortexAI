import express from "express"
import cookieParser from "cookie-parser"
import router from "./routes/auth.route.js"

const app = express()
app.use(express.json())
app.use(cookieParser())
app.use("/", router)
app.get("/", (req, res) => res.json({ message: "hello from auth" }))

export default app
