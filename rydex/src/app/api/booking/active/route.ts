// check if a ride is already going on
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    try {
        await connectDb()
        const session = await auth()
        // not logged in, treat as no ride
        if (!session?.user?.email) {
            return NextResponse.json({ booking: null })
        }
        // session email to db user, need his id
        const user = await User.findOne({ email: session.user.email })
        if (!user) {
            return NextResponse.json({ booking: null })
        }
        // any of these 4 means ride is active
        // otp fields never go out in json
        const booking = await Booking.findOne({
            user: user._id,
            bookingStatus: { $in: ["requested", "awaiting_payment", "confirmed", "started"] }
        }).select("-pickUpOtp -dropOtp -pickUpOtpExpires -dropOtpExpires")

        if (!booking) {
            // idle means user can book again
            return NextResponse.json({ booking: "idle" })
        }
        // payment time over, this booking is dead
        // mark expired, user is free to book again
        const requestedTooOld = booking.bookingStatus === "requested" &&
            Date.now() - new Date(booking.createdAt).getTime() > 3 * 60 * 1000
        if ((booking.bookingStatus === "awaiting_payment" &&
            booking.paymentDeadline && booking.paymentDeadline < new Date()) || requestedTooOld) {
            booking.bookingStatus = "expired"
            await booking.save()
            return NextResponse.json({ booking: "idle" })
        }
        return NextResponse.json({ booking })
    } catch (error) {
        return NextResponse.json(
            { message: "get active booking error" },
            { status: 500 }
        )
    }
}
