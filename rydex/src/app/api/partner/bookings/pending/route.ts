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
            return NextResponse.json({ message: "partner not found" }, { status: 404 })
        }
        // requested means partner has not replied yet
        // only requests sent to this partner
        // otp fields never go out in json
        // requests older than 3 minutes are dead, expire them
        await Booking.updateMany(
            {driver: partner._id, bookingStatus: "requested",
             createdAt: {$lt: new Date(Date.now() - 3*60*1000)}},
            {$set: {bookingStatus: "expired"}}
        )
        const bookings = await Booking.find({
            driver: partner._id,
            bookingStatus: "requested"
        }).select("-pickUpOtp -dropOtp -pickUpOtpExpires -dropOtpExpires")
         .sort({createdAt: 1}).limit(50)
        return NextResponse.json(bookings, { status: 200 })
    } catch (error) {
        return NextResponse.json(
            { message: "fetch pending requests error" },
            { status: 500 }
        )
    }
}
