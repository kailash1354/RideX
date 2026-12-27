// realtime server, kept separate from the app
// in: socket events and /emit calls from main app
// out: live updates to user, driver and ride room
import express from "express"
import dotenv from "dotenv"
import mongoose from "mongoose"
dotenv.config()
const port = process.env.PORT || 5000
const mongodbUrl=process.env.MONGODB_URL
import http from "http"
import crypto from "crypto"
import { Server } from "socket.io"
import User from "./models/user.model.js"

// shared secret with main app, same value on both servers
// not set: old open way, so deploy is safe before env is added
// set: only signed passes and secret /emit pings are allowed
const socketSecret=process.env.SOCKET_SECRET || process.env.AUTH_SECRET || ""
const emitSecret=process.env.SOCKET_SECRET || ""

// small booking model, only fields join-ride check needs
// same bookings collection main app writes to
const Booking=mongoose.models.Booking || mongoose.model("Booking",
  new mongoose.Schema({
    user:{type:mongoose.Schema.Types.ObjectId},
    driver:{type:mongoose.Schema.Types.ObjectId}
  },{collection:"bookings"}))

// compare two secrets without leaking how close a guess was
const secretMatches=(given,want)=>{
  if(typeof given!=="string" || !given || !want)return false
  const a=Buffer.from(given), b=Buffer.from(want)
  return a.length===b.length && crypto.timingSafeEqual(a,b)
}

// check signed pass from main app, return user id or null
// pass shape: base64url(payload).base64url(sign)
const userIdFromToken=(token)=>{
  try {
    if(typeof token!=="string")return null
    const [payload,sign]=token.split(".")
    if(!payload || !sign)return null
    // sign must match our secret, fake pass fails here
    const goodSign=crypto.createHmac("sha256",socketSecret)
      .update(payload).digest("base64url")
    if(!secretMatches(sign,goodSign))return null
    const data=JSON.parse(Buffer.from(payload,"base64url").toString())
    // pass ends in 1 hour, old pass is dead
    if(!data.exp || data.exp<Date.now())return null
    return isValidId(data.userId) ? data.userId : null
  } catch {
    return null
  }
}

// only these events can be sent through /emit
const allowedEvents=["new-booking","accept-booking","reject-booking","cancel-booking"]

// check id format before asking db
const isValidId=(id)=>typeof id==="string" && /^[0-9a-f]{24}$/i.test(id)

const connectDb=async (retry=true) => {
    try {
        await mongoose.connect(mongodbUrl)
        console.log("db connected")
        // server restarted: old socket ids are dead, nobody is online yet
        await User.updateMany({},{isOnline:false,socketId:null})
    } catch (error) {
        console.log("db connect failed:",error.message)
        // try one more time after 5 seconds
        if(retry){
            console.log("retrying db connect in 5s")
            setTimeout(()=>connectDb(false),5000)
        }
    }
}

const app=express()
app.use(express.json())
const server=http.createServer(app)

// only main app can connect here
const io=new Server(server,{
    cors:{
        origin:process.env.NEXT_BASE_URL
    }
})


app.get("/health",(req,res)=>res.json({ok:true}))

// main app posts here to ping one user
app.post("/emit",async (req,res)=>{
// secret set: only main app can ping users, strangers get 401
if(emitSecret && !secretMatches(req.get("x-socket-secret"),emitSecret)){
    return res.status(401).json({success:false,message:"unauthorized"})
}
const {event,userId,data}=req.body || {}
// need a valid user and a known event
if(!userId || !event || !allowedEvents.includes(event) || !isValidId(userId)){
    return res.status(400).json({success:false,message:"invalid userId or event"})
}
try {
    // send to the user room: every open tab of that user gets it
    const room=io.sockets.adapter.rooms.get(`user-${userId}`)
    if(!room || room.size===0){
        return res.json({success:false,message:"user offline"})
    }
    io.to(`user-${userId}`).emit(event,data)
    return res.json({success:true})
} catch (error) {
    console.log("emit error:",error.message)
    return res.json({success:false})
}
})

// check pass before connection opens
// no secret set: let everyone in, old way
io.use((socket,next)=>{
  if(!socketSecret)return next()
  const userId=userIdFromToken(socket.handshake.auth?.token)
  // bad, fake or expired pass: no connection
  if(!userId)return next(new Error("unauthorized"))
  // server now knows the real user, claimed ids are ignored
  socket.authedUserId=userId
  socket.userId=userId
  next()
})

// join own room and mark online in db
const markOnline=async (socket,userId)=>{
  // account switch on same socket: old user goes offline first
  if(socket.userId && socket.userId!==userId){
    socket.leave(`user-${socket.userId}`)
    await User.findOneAndUpdate(
      {_id:socket.userId,socketId:socket.id},
      {socketId:null,isOnline:false})
  }
  socket.userId=userId
  socket.join(`user-${userId}`)
  await User.findByIdAndUpdate(userId,{
    socketId:socket.id,
    isOnline:true
  })
}

// new client connected, listen to his events
io.on("connection",(socket)=>{
   // pass already proved who this is, go online right away
   // no need to wait for identity event
   if(socket.authedUserId){
     markOnline(socket,socket.authedUserId)
       .catch((e)=>console.log("identity error:",e.message))
   }

   // on connect, save who this socket is
   socket.on("identity",async (claimedId)=>{
      try {
        // secret mode: trust signed pass, ignore claimed id
        // no secret: old way, trust claimed id
        const userId=socket.authedUserId || claimedId
        // bad id, ignore it, do not crash
        if(!isValidId(userId))return
        await markOnline(socket,userId)
      } catch (error) {
        console.log("identity error:",error.message)
      }
   })


   // save driver location, [lng, lat] order
   socket.on("update-location",async (payload)=>{
    try {
      const {latitude,longitude}=payload || {}
      // trust socket identity, not the id inside payload
      const userId=socket.userId
      if(!isValidId(userId))return
      if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||
         latitude<-90||latitude>90||longitude<-180||longitude>180)return
      await User.findByIdAndUpdate(userId,{
          socketId:socket.id,
          isOnline:true,
          location:{
              type:"Point",
              coordinates:[longitude,latitude]
          }
      })
    } catch (error) {
      console.log("update-location error:",error.message)
    }
   })

   // user and driver join the same room
   socket.on("join-ride",async (bookingId)=>{
    try {
      if(!bookingId)return
      // secret mode: only this ride's rider or driver can join
      // stranger with a booking id gets nothing
      if(socket.authedUserId){
        if(!isValidId(bookingId))return
        const booking=await Booking.findById(bookingId)
          .select("user driver").lean()
        const me=socket.authedUserId
        if(!booking ||
           (booking.user?.toString()!==me &&
            booking.driver?.toString()!==me))return
      }
      socket.join(`ride-${bookingId}`)
    } catch (error) {
      console.log("join-ride error:",error.message)
    }
   })

   // leave room when page closes, no cross-ride leaks
   socket.on("leave-ride",(bookingId)=>{
    try { if(bookingId) socket.leave(`ride-${bookingId}`) } catch(e){}
   })

   // send driver location to the ride room
   socket.on("driver-location-update",(payload)=>{
    try {
      const {bookingId,latitude,longitude}=payload || {}
      if(!bookingId)return
      // secret mode: only ride room members can send location
      if(socket.authedUserId && !socket.rooms.has(`ride-${bookingId}`))return
      if(!Number.isFinite(latitude)||!Number.isFinite(longitude))return
      io.to(`ride-${bookingId}`).emit("driver-location",{
          bookingId,
          latitude,
          longitude
      })
    } catch (error) {
      console.log("driver-location error:",error.message)
    }
   })

   // chat also goes to the ride room
   socket.on("chat-message",(data)=>{
    try {
      if(!data?.bookingId)return
      // secret mode: only ride room members can send chat
      if(socket.authedUserId && !socket.rooms.has(`ride-${data.bookingId}`))return
      io.to(`ride-${data.bookingId}`).emit("chat-message",data)
    } catch (error) {
      console.log("chat-message error:",error.message)
    }
   })


   // app closed, mark offline
   socket.on("disconnect",async ()=>{
    try {
      if(!socket.userId || !isValidId(socket.userId))return
      // another tab of same user still open: stay online
      const room=io.sockets.adapter.rooms.get(`user-${socket.userId}`)
      if(room && room.size>0)return
      // only clear if db still points at this socket
      await User.findOneAndUpdate(
        {_id:socket.userId,socketId:socket.id},
        {socketId:null,isOnline:false})
    } catch (error) {
      console.log("disconnect error:",error.message)
    }
   })

})




// start server, then connect db
server.listen(port,()=>{
    console.log("server started")
    connectDb()
})
