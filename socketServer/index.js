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
const connectDb=async () => {
    try {
        await mongoose.connect(mongodbUrl)
        console.log("db connected")
    } catch (error) {
        console.log("db error")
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
const {event,userId,data}=req.body
try {
    const user=await User.findById(userId)
    // send only if he is online right now
    if(user.socketId){
io.to(user.socketId).emit(event,data)
    }
    
    return res.json({success:true})
} catch (error) {
    return res.json({success:false})
}
})

// new client connected, listen to his events
io.on("connection",(socket)=>{
  
   // on connect, save who this socket is
   socket.on("identity",async (userId)=>{
      socket.userId=userId
      await User.findByIdAndUpdate(userId,{
        socketId:socket.id,
        isOnline:true
      })

   })


   // save driver location, [lng, lat] order
   socket.on("update-location",async ({userId,latitude,longitude})=>{
    await User.findByIdAndUpdate(userId,{
        location:{
            type:"Point",
            coordinates:[longitude,latitude]
        }
    })
   })

   // user and driver join the same room
   socket.on("join-ride",(bookingId)=>{
    console.log("join ride",bookingId)
    socket.join(`ride-${bookingId}`)
   })

   // send driver location to the ride room
   socket.on("driver-location-update",({bookingId,latitude,longitude,status})=>{
    io.to(`ride-${bookingId}`).emit("driver-location",{
        latitude,
        longitude
    })
   })

   // chat also goes to the ride room
   socket.on("chat-message",(data)=>{
    io.to(`ride-${data.bookingId}`).emit("chat-message",data)
   })


   // app closed, mark offline
   socket.on("disconnect",async ()=>{
    if(!socket.userId)return;
await User.findByIdAndUpdate(socket.userId,{
        socketId:null,
        isOnline:false
      })
   })

})




// start server, then connect db
server.listen(port,()=>{
    console.log("server started")
    connectDb()
})