// full booking detail with driver and vehicle
import { auth } from "@/auth"
import connectDb from "@/lib/db"
import Booking from "@/models/booking.model"
import User from "@/models/user.model"
import { NextRequest, NextResponse } from "next/server"

// in comes bookingId, out goes full ride
export async function POST(req:NextRequest) {
    try {
         await connectDb()
        // no login, no ride detail
        const session = await auth()
        if (!session || !session.user?.email) {
            return NextResponse.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }
const {bookingId}=await req.json()

// populate gives full objects, not just ids
const booking=await Booking.findById(bookingId).populate("user vehicle driver")

return NextResponse.json(booking
                , { status: 200 }
            )

    } catch (error) {
        return NextResponse.json({ message: `get active ride user error ${error}` }
                , { status: 500 }
            )
    }
}