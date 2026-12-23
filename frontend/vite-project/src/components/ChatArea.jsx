import MessageList from "./MessageList"
import Nav from "./Nav"
import ChatInput from "./ChatInput"
import { useSelector, useDispatch } from 'react-redux'
import { useEffect } from 'react'
import getMessages from "../features/getMessages"
import { setMessages, openConversation } from "../redux/messageSlice"

function ChatArea() {
    const {selectedConversation} =useSelector(state=>state.conversation)
    const dispatch=useDispatch()
    useEffect(()=>{
        const conversationId=selectedConversation?._id || null
        dispatch(openConversation(conversationId))
        if(!conversationId) return
        const load=async()=>{
            const messages=await getMessages(conversationId)
            dispatch(setMessages({conversationId,messages}))
        }
        load()
    },[selectedConversation?._id,dispatch])
  return (
    <div className='flex-1 flex flex-col min-w-0'>
        <Nav/>
        <MessageList/>
        <ChatInput/>

        </div>
  )
}

export default ChatArea