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
import { Server } from "socket.io"
import User from "./models/user.model.js"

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

// new client connected, listen to his events
io.on("connection",(socket)=>{

   // on connect, save who this socket is
   socket.on("identity",async (userId)=>{
      try {
        // bad id, ignore it, do not crash
        if(!isValidId(userId))return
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
   socket.on("join-ride",(bookingId)=>{
    try {
      if(!bookingId)return
      console.log("join ride",bookingId)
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
