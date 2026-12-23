import { SystemMessage, HumanMessage } from "@langchain/core/messages"
import { getModel } from "../config/llmModels.js"
import { streamText } from "../utils/llm.js"
import { toModelMessages } from "../utils/history.js"

export const chatAgent=async (state, config) => {
    let search = ""
    if (state.searchResults?.length) {
        search = `Web Search Results: ${JSON.stringify(state.searchResults)}
Answer the user using only the above search results. Do not mention internal tools.`
    } else if (state.agent === "search") {
        search = "Web search returned nothing. Tell the user you could not look this up."
    }

    const systemPrompt=`You are CortexAI, an intelligent AI assistant.

${search}

Rules:
- For simple questions, greetings and short queries, respond naturally in plain text.
- For technical, educational, coding or detailed topics, use clean Markdown.
- Use # for titles and ## for sections, bullet points for lists, numbered lists for steps.
- Use fenced code blocks with language tags for code.
- Keep paragraphs short and readable.`

    const aiResponse = await streamText(getModel("chat"), [
        new SystemMessage(systemPrompt),
        ...toModelMessages(state.history),
        new HumanMessage(state.prompt)
    ], config)

    return { aiResponse }
}
