import { SystemMessage, HumanMessage } from "@langchain/core/messages"
import { getModel } from "../config/llmModels.js"
import { complete, streamText } from "../utils/llm.js"
import { toModelMessages, transcript } from "../utils/history.js"

const MAX_PROJECT_CHARS = 40000

const describeProject = (project) => project
    ? project.files.map(f => `--- ${f.name}\n${f.content}`).join("\n")
    : ""

export const parseFiles = (text) => {
    const json = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim()
    const files = JSON.parse(json).files
    if (!Array.isArray(files) || !files.length ||
        !files.every(f => typeof f?.name === "string" && typeof f?.content === "string")) {
        throw new Error("invalid project")
    }
    return files
}

export const codingAgent=async (state, config) => {
    const current = describeProject(state.project)
    const history = state.history

    const intent = await complete(getModel("intent"), `You are an intent classifier.
Return ONLY one of: CODE_GENERATION, CODE_REVIEW, CODE_EXPLANATION, DEBUGGING, OPTIMIZATION, CONVERSATION, DOCUMENTATION.
${current ? "A project already exists. A request to change, fix or extend it is CODE_GENERATION." : ""}

Recent conversation:
${transcript(history)}

User request:
${state.prompt}`, config)

    // Asking the model to rewrite a truncated project would silently lose code.
    const tooLarge = current.length > MAX_PROJECT_CHARS
    if (intent.includes("CODE_GENERATION") && tooLarge) {
        return { aiResponse: "This project is too large to edit in one pass. Start a new chat for a new project.", artifacts: [] }
    }

    if (!intent.includes("CODE_GENERATION")) {
        const aiResponse = await streamText(getModel("coding"), [
            new SystemMessage(`You are CortexAI Coding Agent. Answer in Markdown. Task type: ${intent}.
${current ? `The user's current project:\n${current.slice(0, MAX_PROJECT_CHARS)}` : ""}`),
            ...toModelMessages(history),
            new HumanMessage(state.prompt)
        ], config)
        return { aiResponse, artifacts: [] }
    }

    // Half-written JSON is not useful to show, so send progress instead of tokens.
    config.configurable.send("status", { message: "Generating code…" })
    const output = await complete(getModel("coding"), [
        new SystemMessage(`You are CortexAI Coding Agent. Generate the requested project.
Default stack: HTML, CSS, JavaScript. Use React / Next.js / Vue ONLY if explicitly requested.
Make it responsive with a modern UI. Use real Unsplash images, never placeholders.
Return ONLY valid JSON, no markdown and no explanation, in this shape:
{"files":[{"name":"index.html","content":"..."},{"name":"style.css","content":"..."},{"name":"script.js","content":"..."}]}
${current ? `Modify the existing project below and return every file in full, including unchanged ones.\n${current}` : ""}`),
        ...toModelMessages(history),
        new HumanMessage(state.prompt)
    ], config)

    let files
    try {
        files = parseFiles(output)
    } catch {
        return {
            aiResponse: "I couldn't generate a complete project — the response was cut off or invalid. Please try again with a smaller or more specific request.",
            artifacts: []
        }
    }

    const aiResponse = `Generated ${files.length} files:\n\n` + files.map(f =>
        `### ${f.name}\n\n\`\`\`${f.name.split(".").pop().toLowerCase()}\n${f.content}\n\`\`\``).join("\n\n")

    return {
        aiResponse,
        artifacts: [{ id: Date.now(), type: "Project", files, title: state.prompt.slice(0, 60) }]
    }
}
