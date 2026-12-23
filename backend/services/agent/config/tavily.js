import { TavilySearch } from "@langchain/tavily"

let tool
export const setSearchForTests = (fake) => { tool = fake }
export const searchtool = () => tool ??= new TavilySearch({
    maxResults:5,
    topic: "general",
    includeImages:true
})
