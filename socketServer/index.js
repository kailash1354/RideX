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
const allowedEvents=["new-booking","accept-booking","reject-booking"]

// check id format before asking db
const isValidId=(id)=>typeof id==="string" && mongoose.Types.ObjectId.isValid(id)

const connectDb=async (retry=true) => {
    try {
        await mongoose.connect(mongodbUrl)
        console.log("db connected")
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


// main app posts here to ping one user
app.post("/emit",async (req,res)=>{
const {event,userId,data}=req.body || {}
// need a valid user and a known event
if(!userId || !event || !allowedEvents.includes(event) || !isValidId(userId)){
    return res.status(400).json({success:false,message:"invalid userId or event"})
}
try {
    const user=await User.findById(userId)
    // user gone, or not online right now
    if(!user || !user.socketId || !io.sockets.sockets.has(user.socketId)){
        return res.json({success:false,message:"user offline"})
    }
    io.to(user.socketId).emit(event,data)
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
        socket.userId=userId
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
      const {userId,latitude,longitude}=payload || {}
      if(!isValidId(userId))return
      await User.findByIdAndUpdate(userId,{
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

   // send driver location to the ride room
   socket.on("driver-location-update",(payload)=>{
    try {
      const {bookingId,latitude,longitude}=payload || {}
      if(!bookingId)return
      io.to(`ride-${bookingId}`).emit("driver-location",{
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
      await User.findByIdAndUpdate(socket.userId,{
          socketId:null,
          isOnline:false
        })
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
