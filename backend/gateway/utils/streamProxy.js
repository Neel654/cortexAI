import http from "node:http"
import https from "node:https"
import { identityHeaders } from "../../shared/internalAuth.js"

// express-http-proxy collects the whole response before replying, which would defeat
// streaming, so the agent route pipes bytes through as they arrive.
export const streamProxy = (serviceUrl) => (req, res) => {
    const target = new URL(serviceUrl.replace(/\/$/, "") + req.url)
    const headers = { ...req.headers, ...identityHeaders(req.user.userId), host: target.host }
    delete headers.cookie
    const upstream = (target.protocol === "https:" ? https : http).request(
        target, { method: req.method, headers }, (reply) => {
            res.writeHead(reply.statusCode, reply.headers)
            reply.pipe(res)
            reply.on("error", () => res.destroy())
        })
    upstream.on("error", () => {
        if (!res.headersSent) res.status(502).json({ message: "agent service unavailable" })
        else res.destroy()
    })
    res.on("close", () => upstream.destroy()) // browser left: stop generating
    req.pipe(upstream)
}
