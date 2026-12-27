// same user schema, copied for socket server
import mongoose, { Document, Mongoose } from "mongoose";



// only fields socket server needs to read or update
const userSchema=new mongoose.Schema({
name:{
    type:String,
    required:true
},
email:{
   type:String,
    required:true,
    unique:true 
},
password:{
    type:String,
},
// user, partner or admin
role:{
    type:String,
    default:"user",
    enum:["user","partner","admin"]
},
isEmailVerified:{
    type:Boolean,
    default:false
},
partnerOnBoardingSteps:{
    type:Number,
    min:0,
    max:8,
    default:0
},
mobileNumber:{
type:String
},
// partner approval state
partnerStatus:{
type:String,
enum:["pending","approved","rejected"],
default:"pending"
},
rejectionReason:{
type:String
},
videoKycStatus:{
    type:String,
    enum:[  "not_required" , "pending","in_progress", "approved", "rejected"],
    default:"not_required"
},
videoKycRoomId:{
     type:String
},
videoKycRejectionReason:{
    type:String
},
// email otp and expiry, same as main app
otp:{
    type:String
},
otpExpiresAt:{
    type:Date
},
// socket id, to send events to this user
socketId:{
    type:String,
    default:null
},
// live location, [lng, lat] for nearby search
location:{
    type:{
        type:String,
        enum:["Point"]
    },
    coordinates:[Number]
}
,
// true while socket is connected
isOnline:{
    type:Boolean,
    default:false,
    index:true
}

},{timestamps:true})

// index for nearby driver search
userSchema.index({location:"2dsphere"})

const User= mongoose.model("User",userSchema)
export default User