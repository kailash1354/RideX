'use client'
// chat inside a ride, live over socket
import axios from 'axios'
import { Send, Sparkles, X } from 'lucide-react'
import { div } from 'motion/react-client'
import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from "motion/react"
import { useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { getSocket } from '@/lib/socket'
// one chat message shape
type message = {
    bookingId: string,
    sender: "user" | "driver",
    text: string,
    createdAt: Date
}
function RideChat({ currentRole, bookingId, userName, driverName }: any) {

    // show other person name on top, fallback if name missing
    const otherName = (currentRole == "user" ? driverName : userName) || "Ride partner"
    const myName = currentRole == "user" ? userName : driverName
    // messages list, last one feeds AI suggestions
    const [messages, setMessages] = useState<message[]>([])
    const [lastMessage, setLastMessage] = useState("")
    // text being typed right now
    const [text, setText] = useState("")
    const { userData } = useSelector((state: RootState) => state.user)
    // AI reply ideas and their loading state
    const [suggestions, setSuggestions] = useState<string[]>([])
    const [showAI, setShowAI] = useState(false)
    const [aiLoading, setAiLoading] = useState(false)
    const [sending, setSending] = useState(false)
    const [sendError, setSendError] = useState("")
    // invisible end point, used for auto scroll
    const messagesEndRef=useRef<HTMLDivElement>(null)

    // scroll down when a new message comes
    useEffect(()=>{
messagesEndRef.current?.scrollIntoView({behavior:"smooth"})
    },[messages])
    // save first, then send live over socket
    const sendMsg = async () => {
        const cleanText = text.trim()
        if (!cleanText || sending) return
        setSending(true); setSendError("")
        const socket=getSocket()
        try {
            // save message in DB first
            const { data } = await axios.post("/api/chat/send", {
                sender: currentRole,
                text: cleanText,
                bookingId
            })
            // then push it live to other side
            // socket echoes it back to this room too, so no local add here
            socket.emit("chat-message",data)
            // sent, clear the input box
            setText("")
        } catch (error:any) {
            // send failed, keep the typed text so user can retry
            setSendError(error?.response?.data?.message || "Message not sent, try again")
        } finally { setSending(false) }
    }
    // load old messages when chat opens
    const getAllMsgs = async () => {
        try {
            // old messages for this booking
            const { data } = await axios.post("/api/chat/get-all", {
                bookingId
            })
            const list = Array.isArray(data) ? data : []
            // merge with live ones that arrived during fetch, no duplicates
            setMessages(prev=>{
                const ids=new Set(list.map((m:any)=>m._id))
                return [...list, ...prev.filter((m:any)=>m._id && !ids.has(m._id))]
            })
            // keep latest message TEXT for AI context
            // storing the whole object sent "[object Object]" to the backend
            setLastMessage(list[list.length - 1]?.text || "")
        } catch (error:any) {
        }
    }

    // only hour and minute under bubble
    const formatTime = (dateInput: Date | string) => {
        const date = new Date(dateInput)
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    }

    // load history once on open
    useEffect(() => {
        getAllMsgs()
    }, [bookingId])

    // incoming messages join the list live
    useEffect(()=>{
       const socket=getSocket()
       // new message arrives, add to list
       // named handler, cleanup removes only this listener
       // join room here too, chat must not depend on parent page
       const join=()=>socket.emit("join-ride",bookingId)
       join()
       socket.on("connect",join)
       const onChatMessage = (data:any)=>{
        if (!data || data.bookingId !== bookingId) return
        setMessages(prev=> prev.some((m:any)=>m._id && m._id===data._id) ? prev : [...prev,data])
        if (data.text) setLastMessage(data.text)
       }
       socket.on("chat-message",onChatMessage)

       // stop listening when chat closes
       return ()=>{socket.off("chat-message",onChatMessage); socket.off("connect",join)}
    },[bookingId])
    // get reply ideas from the last message
    const getAISuggestions = async () => {
        // open AI box with loading dots
        setAiLoading(true)
        setShowAI(true)
        try {
            // backend asks AI for reply ideas
            // send plain message text, never a message object
            const latestText = [...messages].reverse().find(m => m.sender !== currentRole)?.text
                || lastMessage || messages[messages.length - 1]?.text || ""
            const { data } = await axios.post("/api/chat/ai-suggestions", {
                role: currentRole, lastMessage: String(latestText)
            })

            // AI reply comes as JSON text, sometimes wrapped in ```json fences
            const raw = typeof data === "string"
                ? data.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "")
                : data
            const jsonData = typeof raw === "string" ? JSON.parse(raw) : raw
            setSuggestions(Array.isArray(jsonData?.suggestions) ? jsonData.suggestions.filter((s:any)=>typeof s === "string") : [])
            setAiLoading(false)
        } catch (error) {
            setAiLoading(false)
        }
    }
    return (
        <div className='flex flex-col h-full min-h-0 bg-white rounded-2xl overflow-hidden border border-zinc-100'>

            {/* chat header, other person */}
            <div className='flex-shrink-0 flex items-center gap-3 px-4 py-3 bg-white border-b border-zinc-100'>
                <div className='relative flex-shrink-0'>
                    <div className='w-9 h-9 rounded-xl bg-zinc-950 flex items-center justify-center text-white text-xs font-bold'>
                        {(otherName || "?").charAt(0).toUpperCase()}
                    </div>
                    <span className='absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-white' />
                </div>

                <div className='flex-1 min-w-0'>
                    <p className='text-sm font-bold text-zinc-900 leading-none'>{otherName}</p>
                    <p className='text-[11px] text-emerald-500 font-semibold mt-0.5'>Active Now</p>
                </div>
            </div>

            {/* messages area */}
            <div
                className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-zinc-50"
                style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
                <style>{`div::-webkit-scrollbar { display: none; }`}</style>

                {/* empty chat message */}
                {messages.length === 0 && (
                    <div className='flex flex-col items-center justify-center h-full gap-3 py-16'>
                        <div className='w-12 h-12 rounded-2xl bg-zinc-100 flex items-center justify-center'>
                            <Send size={18} className="text-zinc-400" />
                        </div>
                        <p className='text-sm text-zinc-400 font-medium'>No messages yet</p>
                        <p className='text-xs text-zinc-300'>Start the conversation below</p>
                    </div>
                )}


                {/* message bubbles, mine right, theirs left */}
                {messages.length > 0 && (
                    messages.map((m, i) => {
                        // my message or other side message
                        const isMine = m.sender === currentRole
                        return (
                            <motion.div
                                key={i}
                                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                className={`flex items-end gap-2 ${isMine ? "justify-end" : "justify-start"}`}
                            >
                                <div className={`max-w-[72%] px-3.5 py-2.5 text-sm leading-relaxed rounded-2xl shadow-sm ${isMine
                                    ? "bg-zinc-950 text-white rounded-br-sm"
                                    : "bg-white border border-zinc-200 text-zinc-900 rounded-bl-sm"
                                    }`}>
                                    <p className='break-words'>{m.text}</p>
                                    <span className='text-[8px] text-zinc-400'>{formatTime(m.createdAt)}</span>

                                </div>

                            </motion.div>
                        )
                    })
                )}
            {/* scroll target at the bottom */}
            <div ref={messagesEndRef}/>
            </div>


            {/* AI suggestions box */}
            <AnimatePresence>
                {showAI && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex-shrink-0 overflow-hidden border-t border-zinc-100 bg-white"
                    >
                        <div className='px-4 pt-3 pb-2'>
                            <div className='flex items-center justify-between mb-2'>
                                <div className='flex items-center gap-1.5'>
                                    <Sparkles size={12} className="text-violet-500" />
                                    <span className='text-[11px] font-semibold text-zinc-500 uppercase tracking-wider'>AI Suggestions</span>
                                </div>
                                <button onClick={() => setShowAI(false)}>
                                    <X size={14} className="text-zinc-400 hover:text-zinc-600" />
                                </button>
                            </div>


                            {/* loading dots, then suggestion list */}
                            {aiLoading ? (
                                <div className='flex flex-col gap-1.5'>
                                    {[1, 2, 3].map((i) => (
                                        <div key={i} className="h-9 bg-zinc-100 rounded-xl animate-pulse" />
                                    ))}
                                </div>
                            ) : (
                                <div className='flex flex-col gap-1.5'>
                                    {/* tap suggestion, it fills the input */}
                                    {suggestions.map((s, i) => (
                                        <motion.div
                                            key={i}
                                            whileTap={{ scale: 0.98 }}
                                            onClick={() => { setText(s); setShowAI(false); }}
                                            className="text-left text-sm text-zinc-700 bg-zinc-50 hover:bg-violet-50
                                 hover:text-violet-700 border border-zinc-100 hover:border-violet-200
                                 px-3 py-2 rounded-xl transition-all"
                                        >
                                            {s}
                                        </motion.div>
                                    ))}

                                    <button 
                                    onClick={getAISuggestions}
                                    className='text-[11px] text-violet-500 hover:text-violet-700 font-semibold
                               text-center mt-1 transition-colors'>
                               Refresh Suggestions
                                    </button>
                                </div>
                            )}


                        </div>

                    </motion.div>

                )}
            </AnimatePresence>


            {/* type and send row */}
            <div className='flex-shrink-0 px-4 pb-4 pt-2 bg-white'>
                <div className='flex items-center gap-2 bg-zinc-100 rounded-2xl pl-3 pr-1.5 py-1.5'>
                   {/* AI button, always visible, even before first message */}
                    <motion.button
                     whileTap={{ scale: 0.9 }}
            onClick={()=>getAISuggestions()}
            className={`flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
              showAI
                ? "bg-violet-600 text-white"
                : "bg-white text-violet-500 hover:bg-violet-50 border border-zinc-200"
            }`}
                    >
                        <Sparkles size={14}/>

                    </motion.button>

                   <input 
                   type="text" 
                   value={text}
                   placeholder='Message...'
                   onChange={(e)=>setText(e.target.value)}
                   onKeyDown={(e)=>{ if (e.key === "Enter") sendMsg() }}
                   className='flex-1 bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none py-1.5 min-w-0'/>

                   {/* send button, off when empty */}
                   <motion.button
                    whileTap={{ scale: 0.88 }}
            onClick={() => sendMsg()}
            disabled={!text.trim()}
            className={`flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
              text.trim()
                ? "bg-zinc-950 text-white hover:bg-zinc-800"
                : "bg-transparent text-zinc-300 cursor-not-allowed"
            }`}
                   >
<Send size={14}/>
                   </motion.button>
                </div>
            </div>


        </div>
    )
}

export default RideChat
