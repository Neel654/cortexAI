import { createSlice } from "@reduxjs/toolkit";

// Everything is tagged with a conversation ID, so a reply that is still streaming can
// never appear in a different chat after the user switches.
const messageSlice=createSlice({
    name:"message",
    initialState:{
        conversationId:null,
        messages:[],
        artifacts:[],
        busy:false
    },
    reducers:{
        openConversation:(state,action)=>{
            if(state.conversationId===action.payload) return
            state.conversationId=action.payload
            state.messages=[]
            state.artifacts=[]
        },
        setMessages:(state,action)=>{
            const {conversationId,messages}=action.payload
            // Do not overwrite a reply that is being streamed into this view.
            if(state.conversationId!==conversationId || state.messages.some(m=>m.streaming)) return
            state.messages=messages
            state.artifacts=[...messages].reverse().find(m=>m.artifacts?.length)?.artifacts || []
        },
        addMessage:(state,action)=>{
            const {conversationId,message}=action.payload
            if(state.conversationId===conversationId) state.messages.push(message)
        },
        updateMessage:(state,action)=>{
            const {conversationId,localId,changes,appendText,artifacts}=action.payload
            if(state.conversationId!==conversationId) return
            const message=state.messages.find(m=>m.localId===localId)
            if(message){
                if(appendText) message.content+=appendText
                Object.assign(message,changes)
            } else if(changes && changes.streaming===false){
                // The user left and came back while it was generating.
                state.messages.push({localId,role:"assistant",content:"",...changes})
            }
            if(artifacts?.length) state.artifacts=artifacts
        },
        setBusy:(state,action)=>{
            state.busy=action.payload
        }
    }
})

export const {openConversation,setMessages,addMessage,updateMessage,setBusy}=messageSlice.actions
export default messageSlice.reducer
