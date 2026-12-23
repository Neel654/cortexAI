import "dotenv/config" // must stay first: later imports read process.env when they load
import app from "./app.js"

const port = process.env.PORT || 3000
app.listen(port, () => console.log(`gateway started at ${port}`))
