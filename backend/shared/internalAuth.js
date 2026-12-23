import { timingSafeEqual } from "node:crypto"

// Chat and agent services trust x-user-id only from callers that know INTERNAL_SECRET
// (the gateway, and the agent service acting for the same user).
export const requireIdentity = (req, res, next) => {
    const expected = Buffer.from(process.env.INTERNAL_SECRET || "")
    const given = Buffer.from(String(req.headers["x-internal-secret"] || ""))
    const userId = req.headers["x-user-id"]
    if (!expected.length || given.length !== expected.length || !timingSafeEqual(given, expected) || !userId) {
        return res.status(401).json({ message: "unauthorized" })
    }
    req.userId = String(userId)
    next()
}

export const identityHeaders = (userId) => ({
    "x-user-id": String(userId),
    "x-internal-secret": process.env.INTERNAL_SECRET
})
