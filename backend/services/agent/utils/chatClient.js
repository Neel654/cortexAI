import axios from "axios"
import { identityHeaders } from "../../../shared/internalAuth.js"
import { MAX_MESSAGES } from "./history.js"

const options = (userId) => ({ headers: identityHeaders(userId), timeout: 10000 })

export const loadHistory = async (userId, conversationId) => {
    const { data } = await axios.get(
        `${process.env.CHAT_SERVICE}/get-messages/${encodeURIComponent(conversationId)}?limit=${MAX_MESSAGES}`,
        options(userId))
    return data
}

export const saveMessage = async (userId, message) => {
    await axios.post(`${process.env.CHAT_SERVICE}/save-message`, message, options(userId))
}
