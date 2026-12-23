import { searchtool } from "../config/tavily.js"

export const searchAgent = async (state, config) => {
    config.configurable.send("status", { message: "Searching the web…" })
    try {
        const results = await searchtool().invoke({ query: state.prompt })
        return { searchResults: results.results || [], images: results.images || [] }
    } catch (error) {
        console.error("search failed:", error.message)
        return { searchResults: [], images: [] }
    }
}
