// full booking detail with driver and vehicle
import { auth } from "@/auth"
import connectDb from "@/lib/db"
import Booking from "@/models/booking.model"
import User from "@/models/user.model"
import mongoose from "mongoose"
import { NextRequest, NextResponse } from "next/server"

// in comes bookingId, out goes full ride
export async function POST(req:NextRequest) {
    try {
         await connectDb()
        // no login, no ride detail
        const session = await auth()
        if (!session || !session.user?.email) {
            return NextResponse.json({ message: "unauthorized" }
                , { status: 401 }
            )
        }
const {bookingId}=await req.json()
// bad id format, do not hit db with it
if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    return NextResponse.json({message:"invalid booking id"},{status:400})
}

// populate gives full objects, not just ids
const me=await User.findOne({email:session.user.email})
const booking=await Booking.findById(bookingId).select("-pickUpOtp -dropOtp -pickUpOtpExpires -dropOtpExpires").populate({path:"user",select:"name mobileNumber"}).populate("vehicle").populate({path:"driver",select:"name mobileNumber"})
// only rider or driver of this booking can see it
const riderId=(booking?.user as any)?._id?.toString()
const driverId=(booking?.driver as any)?._id?.toString()
if(!booking || (riderId!==me?._id.toString() && driverId!==me?._id.toString())){
    return NextResponse.json({message:"booking not found"},{status:404})
}

// payment time over, mark expired before sending
if (booking.bookingStatus === "awaiting_payment" &&
    booking.paymentDeadline && booking.paymentDeadline < new Date()) {
    booking.bookingStatus = "expired"
    await booking.save()
}

return NextResponse.json(booking
                , { status: 200 }
            )

    } catch (error) {
        return NextResponse.json({ message: "get active ride user error" }
                , { status: 500 }
            )
    }
}