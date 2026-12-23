import proxy from "express-http-proxy"
import { identityHeaders } from "../../shared/internalAuth.js"

export const proxyWithHeader=(serviceUrl) =>{
    return proxy(serviceUrl,{
        proxyReqOptDecorator:(proxyReqOpts,srcReq) =>{
            // Overwrites anything the client sent under these names.
            Object.assign(proxyReqOpts.headers, identityHeaders(srcReq.user.userId))
            return proxyReqOpts
        }
    })
}
