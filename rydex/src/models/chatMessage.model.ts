// chat messages for one booking
import mongoose from "mongoose";

const chatMessageSchema=new mongoose.Schema({
    // link message to its ride booking
    bookingId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Booking",
        required:true
    },
     // who sent it, user or driver
     sender:{
        type:String,
        enum:["user","driver"],
        required:true
    },
     text:{
        type:String,
        required:true
    }
},{timestamps:true}) // createdAt tells message time

chatMessageSchema.index({bookingId:1, createdAt:1})

const ChatMessage=mongoose.models.ChatMessage || mongoose.model("ChatMessage",chatMessageSchema)
export default ChatMessage