import { getModel } from "../config/llmModels.js"
import { complete } from "../utils/llm.js"
import { transcript } from "../utils/history.js"
import axios from "axios"
import { uploadToS3 } from "../utils/uploadToS3.js"
import { getFromS3 } from "../utils/getFromS3.js"

export const visionAgent=async (state, config) => {
    const { send, signal } = config.configurable
    if (!process.env.AWS_BUCKET_NAME) {
        return { aiResponse: "Image generation is not configured on this server.", images: [] }
    }
    send("status", { message: "Generating image…" })

    const prompt = await complete(getModel("image"), `Turn the request into a detailed image generation prompt
(lighting, composition, colour, detail). Use the recent conversation for follow-ups.
Return only the prompt.

Recent conversation:
${transcript(state.history)}

Request:
${state.prompt}`, config)

    const imageRes = await axios.get(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}`,
        { responseType: "arraybuffer", timeout: 60000, signal })
    const contentType = imageRes.headers["content-type"] || "image/jpeg"
    const ext = contentType.includes("png") ? "png" : "jpg"
    const imageKey = `images/${Date.now()}-${state.conversationId}.${ext}`
    await uploadToS3(imageKey, Buffer.from(imageRes.data), contentType)

    return {
        aiResponse: "Here's your generated image:",
        images: [await getFromS3(imageKey, 24 * 60 * 60)]
    }
}
