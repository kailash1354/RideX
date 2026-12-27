// new ride requests waiting for partner reply
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    try {
        await connectDb()
        const session = await auth()
        // only a logged-in partner, no login no data
        if (!session?.user?.email || session.user.role !== "partner") {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        // get partner record from email
        const partner = await User.findOne({ email: session.user.email })
        if (!partner) {
            return NextResponse.json({ message: "partner not found" }, { status: 400 })
        }
        // requested means partner has not replied yet
        // only requests sent to this partner
        // otp fields never go out in json
        const bookings = await Booking.find({
            driver: partner._id,
            bookingStatus: "requested"
        }).select("-pickUpOtp -dropOtp -pickUpOtpExpires -dropOtpExpires")
        return NextResponse.json(bookings, { status: 200 })
    } catch (error) {
        return NextResponse.json(
            { message: `fetch pending req  error ${error}` },
            { status: 500 }
        )
    }
}
