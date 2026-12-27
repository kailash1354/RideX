// partner current ride, for page refresh
import { auth } from "@/auth"
import connectDb from "@/lib/db"
import Booking from "@/models/booking.model"
import User from "@/models/user.model"
import { NextResponse } from "next/server"

export async function GET() {
    try {
         await connectDb()
        const session = await auth()
        if (!session || !session.user?.email) {
            return NextResponse.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

// find partner from login email
const user=await User.findOne({email:session.user.email})
// confirmed or started means active
// findOne, partner has one live ride
const booking=await Booking.findOne({
    driver:user?._id,
    bookingStatus:{$in:[ "confirmed", "started"]}
// full user, vehicle, driver details too
}).select("-pickUpOtp -dropOtp -pickUpOtpExpires -dropOtpExpires").populate("user vehicle driver")

// send ride, or null if none
return NextResponse.json(booking
                , { status: 200 }
            )

    } catch (error) {
        return NextResponse.json({ message: `get active ride for partner error ${error}` }
                , { status: 500 }
            )
    }
}