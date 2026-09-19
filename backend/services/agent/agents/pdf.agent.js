import { getModel } from "../config/llmModels.js"

export const pdfAgent=async (state) => {
    try{
        const llm=await getModel("pdf")
        const prompt=`
        You are an expert document writer.

Return ONLY valid JSON.

Do NOT return markdown.

Do NOT return explanations.

Structure:

{
"title":"",
"subtitle":"",
"sections":[
{
"heading":"",
"points":[]
}
]
}

Generate 4-8 sections.

Each section should have 3-6 concise bullet points.

Topic:

${state.prompt}
        `
        const res=await llm.invoke(prompt)
        const content=String(res.content||"").replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"").trim()
        const parsed=JSON.parse(content)
        const title=parsed.title||state.prompt
        const subtitle=parsed.subtitle||""
        const sections=parsed.sections||[]

        const aiResponse=`# ${title}\n\n${subtitle?`*${subtitle}*\n\n`:""}`+sections.map(s=>
            `## ${s.heading||""}\n\n`+ (s.points||[]).map(p=>`- ${p}`).join("\n")
        ).join("\n\n")

        return {
            ...state,
            aiResponse
        }
    }catch(error){
        return {
            ...state,
            aiResponse:"❌ Failed to generate document."
        }
    }
}