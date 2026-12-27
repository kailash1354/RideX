// all users here, role says who is who
import mongoose, { Document, Mongoose } from "mongoose";

type VideoKycStatus=
   "not_required"
  | "pending"
  | "in_progress"
  | "approved"
  | "rejected";


export interface IUser extends Document{
name:string;
email:string;
password?:string;
role:"user" | "partner" | "admin"
isEmailVerified?:boolean
otp?:string,
otpExpiresAt?:Date
resetOtp?:string,
resetOtpExpiry?:Date
resetOtpAttempts?:number
partnerOnBoardingSteps:number
mobileNumber?:string
partnerStatus:"pending" | "approved" | "rejected"
rejectionReason?:string
videoKycStatus:VideoKycStatus
videoKycRoomId:string
videoKycRejectionReason:string
socketId:string |null
location?:{
    type:"Point",
    coordinates:[number,number]
}
isOnline:boolean
createdAt:Date;
updatedAt:Date;
}

// one schema for user, partner and admin
const userSchema=new mongoose.Schema<IUser>({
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
    // hidden by default, ask with +password
    select:false,
},
// role decides which pages he can open
role:{
    type:String,
    default:"user",
    enum:["user","partner","admin"]
},
isEmailVerified:{
    type:Boolean,
    default:false
},
// how far partner onboarding has gone
partnerOnBoardingSteps:{
    type:Number,
    min:0,
    max:8,
    default:0
},
mobileNumber:{
type:String
},
// admin approval for partner
partnerStatus:{
type:String,
enum:["pending","approved","rejected"],
default:"pending"
},
rejectionReason:{
type:String
},
// video kyc stage for partner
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
// email otp and its expiry time
otp:{
    type:String,
    // hidden by default, ask with +otp
    select:false
},
otpExpiresAt:{
    type:Date
},
// password reset otp hash and its expiry time
resetOtp:{
    type:String,
    // hidden by default, ask with +resetOtp
    select:false
},
resetOtpExpiry:{
    type:Date,
    select:false
},
// wrong reset tries, too many clears the otp
resetOtpAttempts:{
    type:Number,
    default:0,
    select:false
},
// driver socket id, to send ride requests
socketId:{
    type:String,
    default:null
},
// driver live location, [lng, lat] for geo search
location:{
    type:{
        type:String,
        enum:["Point"]
    },
    coordinates:[Number]
}
,
// online drivers only get ride requests
isOnline:{
    type:Boolean,
    default:false,
    index:true
}

},{timestamps:true})

// index for nearby driver search
userSchema.index({location:"2dsphere"})

const User=mongoose.models.User || mongoose.model("User",userSchema)
export default User