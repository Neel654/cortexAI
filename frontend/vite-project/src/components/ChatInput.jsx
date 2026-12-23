import { useState } from 'react'
import { Code2, Globe, ImageIcon, MessageSquare, Send, Zap } from "lucide-react"
import { useSelector, useDispatch } from 'react-redux'
import sendMessage from '../features/sendMessage'
import { addMessage, updateMessage, openConversation, setBusy } from '../redux/messageSlice'
import { createConversation } from '../features/createConversation'
import { updateConversation } from '../features/updateConversation'
import { setSelectedConversation, addConversations, setConvTitle } from '../redux/conversationSlice'

function ChatInput() {
    const[value,setValue]=useState("")
    const [selectedAgent,setSelectedAgent]=useState("Auto")
    const {selectedConversation}=useSelector(state=>state.conversation)
    const dispatch=useDispatch()
    const busy=useSelector(state=>state.message.busy)
    const handleSendMessage=async()=>{
        const prompt=value.trim()
        if(!prompt || busy) return
        dispatch(setBusy(true))
        try{
            let conversation=selectedConversation
            if(!conversation){
                const conv=await createConversation()
                if(!conv?._id) return
                dispatch(setSelectedConversation(conv))
                dispatch(addConversations(conv))
                conversation=conv
            }
            const conversationId=conversation._id
            dispatch(openConversation(conversationId))

            if(conversation.title=="New Chat"){
                const title=prompt.slice(0,40)
                await updateConversation({id:conversationId,title})
                dispatch(setConvTitle({conversationId,title}))
            }

            const localId=crypto.randomUUID()
            const update=(payload)=>dispatch(updateMessage({conversationId,localId,...payload}))
            dispatch(addMessage({conversationId,message:{localId:`${localId}-user`,role:"user",content:prompt}}))
            dispatch(addMessage({conversationId,message:{localId,role:"assistant",content:"",status:"Thinking…",streaming:true}}))
            setValue("")

            let text=""
            try{
                await sendMessage({prompt,conversationId,agent:selectedAgent.toLowerCase()},(event,data)=>{
                    if(event==="status") update({changes:{status:data.message}})
                    if(event==="token"){
                        text+=data.text
                        update({changes:{status:null},appendText:data.text})
                    }
                    if(event==="done") update({
                        changes:{content:data.answer,images:data.images,status:null,streaming:false},
                        artifacts:data.artifacts
                    })
                })
            }catch(error){
                update({changes:{content:`${text}${text?"\n\n":""}⚠️ ${error.message}`,status:null,streaming:false}})
            }
        }finally{
            dispatch(setBusy(false))
        }
    }
const agents=[
    {
        id:"auto",
        icon:Zap,
        label:"Auto"
    },
    {
        id:"chat",
        icon:MessageSquare,
        label:"Chat"
    },
    {
        id:"coding",
        icon:Code2,
        label:"Coding"
    },
    {
        id:"image",
        icon:ImageIcon,
        label:"Vision"
    },
    {
        id:"search",
        icon:Globe,
        label:"Search"
    }
]


  return (
    <div className='w-full overflow-hidden px-3 md:px-5 py-4 border-t border-white/[0.06] bg-[#0d0f14]'>
        <div className='flex flex-col gap-2 bg-white/[0.03] border border-white/[0.07] rounded-2xl px-4 pt-3.5 pb-3'>
        
        <div className='flex w-[80%] gap-2 pr-2 flex-wrap'>
            {agents.map((agent)=>{
                const isActive=selectedAgent===agent.label
                const Icon=agent.icon
                return(
                    <div 
                    onClick={
                    ()=>setSelectedAgent(agent.label)
                    }
                    className={`
                    flex-shrink-0 cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border transition-all
                    
                    ${isActive ?
                    "bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-[0_1px_8px_rgba(99,102,241,.35)]"
                    :
                    "bg-white/[0.03] text-slate-400 border-white/[0.06] hover:bg-white/[0.07]"
                }
                `}>
                    <Icon size={14} className={
                        isActive ? "text-white" : "text-slate-500"
                    }/>

                    {agent.label}
                    </div>
                )

            })}
        </div>
        
        <textarea
        placeholder='Ask Anything...'
        onChange={(e)=>setValue(e.target.value)}
        value={value}
        className='w-full bg-transparent outline-none resize-none text-[14px] text-slate-200 placeholder:text-slate-600 leading-relaxed [scrollbar-width:none] [&::-webkit-scrollbar]:hidden disabled:opacity-50'
        onKeyDown={(e)=>{
            if(e.key==="Enter" && !e.shiftKey){
                e.preventDefault()
                handleSendMessage()
            }
        }}
        rows={3}/>
        <div className='flex items-center justify-between'>
            <span/>
            <button
            disabled={!value.trim() || busy}
            onClick={handleSendMessage}
            className={`flex items-center justify-center w-8 h-8 rounded-lg border-none cursor-pointer transition-all duration-150 ${value.trim()? "bg-linear-to-br from-indigo-500 to-violet-700 hover:opacity-90 text-white" : "bg-white/[0.05] text-slate-600 cursor-not-allowed"}`}>
                <Send size={15}/>
            </button>
        </div>
        </div>
    </div>
  )
}


export default ChatInput
