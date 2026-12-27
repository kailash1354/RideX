// partner vehicle and its fare rates
import mongoose from "mongoose";

export type vehicleType=
    "bike" |
    "car"  |
    "loading"|
    "truck" |
    "auto" 



export interface IVehicle{
    owner:mongoose.Types.ObjectId
    type:vehicleType,
    vehicleModel:string,
    number:string,
    imageUrl?:string,
    baseFare?:number,
    pricePerKM?:number,
    waitingCharge?:number,
    status:"approved" | "pending" | "rejected",
    rejectionReason?:string,
    isActive:boolean,
    createdAt:Date,
    updatedAt:Date

}


const vehicleSchema=new mongoose.Schema<IVehicle>({

    // partner who owns this vehicle
    owner:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },
    // only these vehicle types allowed
    type:{
        type:String,
        enum:[ "bike","car" ,"loading", "truck" ,"auto" ],
        required:true
    },
    // number plate, same plate cannot repeat
    number:{
        type:String,
        required:true,
        unique:true
    },
    vehicleModel:{
        type:String,
        required:true
    },
    imageUrl:String,
    // base fare and per km rate
    baseFare:Number,
    pricePerKM:Number,
    waitingCharge:Number,
   // pending first, admin approves or rejects
   status:{
    type:String,
    enum:["approved","rejected","pending"],
    default:"pending"
   },
    rejectionReason:String,
    // off means vehicle not taking rides
    isActive:{
        type:Boolean,
        default:true
    },

},{timestamps:true})

// reuse model if already made, hot reload safe
const Vehicle=mongoose.models.Vehicle || mongoose.model("Vehicle",vehicleSchema)
export default Vehicle

