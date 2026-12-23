import "dotenv/config" // must stay first: later imports read process.env when they load
import app from "./app.js"
import connectDb from "./config/db.js"

const port = process.env.PORT || 3001

try {
    await connectDb()
} catch (error) {
    console.error("db error", error.message)
    process.exit(1)
}
app.listen(port, () => console.log(`auth started at ${port}`))
