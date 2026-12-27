// one ride booking and its status
import mongoose from "mongoose";

export type BookingStatus = 
"idle"
    |  "requested"
    | "awaiting_payment"
    | "confirmed"
    | "started"
    | "completed"
    | "cancelled"
    | "rejected"
    | "expired";

export type PaymentStatus = "pending"
    | "paid"
    | "cash"
    | "failed";


export interface IBooking {
    _id?:mongoose.Types.ObjectId
    user: mongoose.Types.ObjectId
    driver: mongoose.Types.ObjectId
    vehicle: mongoose.Types.ObjectId

    pickUpAddress: string
    dropAddress: string

    pickUpLocation: {
        type: "Point",
        coordinates: [number, number]
    }
    dropLocation: {
        type: "Point",
        coordinates: [number, number]
    }

    fare: number

    userMobileNumber: string
    driverMobileNumber: string

    bookingStatus: BookingStatus
    paymentStatus: PaymentStatus
    // razorpay order made for this booking, verify must match it
    razorpayOrderId?: string
    paymentDeadline:Date
    adminCommission: number
    partnerAmount: number

    pickUpOtp: string,
    pickUpOtpExpires: Date
    dropOtp: string,
    dropOtpExpires: Date,
    createdAt?: Date
    updatedAt?: Date
}

const bookingSchema = new mongoose.Schema<IBooking>({

    // who booked, who drives, which vehicle
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    driver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    vehicle: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Vehicle",
        required: true
    },
    // address text user sees on screen
    pickUpAddress: {
        type: String,
        required: true
    },
    dropAddress: {
        type: String,
        required: true
    }
    ,
    // coordinates are [lng, lat], not lat first
    pickUpLocation: {
        type: {
            type: String,
            enum: ["Point"]
        },
        coordinates: [Number]
    },
    dropLocation: {
        type: {
            type: String,
            enum: ["Point"]
        },
        coordinates: [Number]
    },
    // total price user pays for ride
    fare:{
        type:Number,
        required:true
    },
    userMobileNumber:{
        type:String,
        required:true
    },
    driverMobileNumber:{
        type:String,
        required:true
    },
    // which stage the ride is at
    bookingStatus:{
        type:String,
        enum:["idle","requested", "awaiting_payment","confirmed","started","completed","cancelled","rejected","expired"],
        default:"idle"
    },
    // pending, paid, cash or failed
    paymentStatus:{
        type:String,
        enum:["pending","paid","cash","failed"],
        default:"pending"
    },
    // razorpay order id, saved when payment starts
    razorpayOrderId:{
     type:String
    },
    // pay before this time, else booking expires
    paymentDeadline:{
     type:Date
    },
    // admin share and partner share of fare
    adminCommission:{
        type:Number,
        default:0
    },
     partnerAmount:{
        type:Number,
        default:0
    },
    // otp at pickup and drop
    pickUpOtp:{
        type:String,

    },
    dropOtp:{
        type:String,
        
    }
    ,
    // otp works only till this time
    pickUpOtpExpires:{
        type:Date
    },
     dropOtpExpires:{
        type:Date
    }



}, { timestamps: true })


const Booking=mongoose.models.Booking || mongoose.model("Booking",bookingSchema)
export default Booking