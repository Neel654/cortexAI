import { StateGraph } from "@langchain/langgraph";
import { agentState } from "./state.js";
import { router } from "./router.js";
import { visionAgent } from "../agents/vision.agent.js";
import { searchAgent } from "../agents/search.agent.js";
import { codingAgent } from "../agents/coding.agent.js";
import { chatAgent } from "../agents/chat.agent.js";

const workflow=new StateGraph(agentState)
    .addNode("router",router)
    .addNode("chat",chatAgent)
    .addNode("coding",codingAgent)
    .addNode("vision",visionAgent)
    .addNode("search",searchAgent)
    .addEdge("__start__","router")
    .addConditionalEdges("router",(state)=>state.agent,["chat","coding","vision","search"])
    .addEdge("search","chat")
    .addEdge("chat","__end__")
    .addEdge("coding","__end__")
    .addEdge("vision","__end__")

export const graph=workflow.compile()
