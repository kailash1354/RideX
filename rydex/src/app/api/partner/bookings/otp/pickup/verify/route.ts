// check pickup otp given to driver
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

export async function POST(req: NextRequest) {
    try {
        // only a logged-in partner can do otp steps
        const session = await auth()
        if (!session?.user?.email || session.user.role !== "partner") {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        await connectDb()
        const me = await User.findOne({ email: session.user.email })
        if (!me) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        // otp partner typed, user told him
        const { bookingId, otp } = await req.json()
        if (!mongoose.isValidObjectId(bookingId)) return NextResponse.json({message:"invalid booking id"},{status:400})
        const booking = await Booking.findById(bookingId)
        if (!booking) {
            return NextResponse.json({ message: "booking not found" }, { status: 400 })
        }
        // only the assigned driver, not any partner
        if (booking.driver.toString() !== me._id.toString()) {
            return NextResponse.json({ message: "unauthorized" }, { status: 403 })
        }
        // pickup otp only when ride is confirmed
        if (booking.bookingStatus !== "confirmed") {
            return NextResponse.json({ message: "invalid" }, { status: 400 })
        }
        if (!booking.pickUpOtp) {
            return NextResponse.json({ message: "pickup otp not generated" }, { status: 400 })
        }
        // expired otp should not work
        if (!booking.pickUpOtpExpires || booking.pickUpOtpExpires < new Date()) {
            return NextResponse.json({ message: "otp expired" }, { status: 400 })
        }
        if (booking.pickUpOtp !== String(otp)) {
            booking.otpAttempts = (booking.otpAttempts || 0) + 1
            // 5 wrong tries: otp dies, driver must send a fresh one
            if (booking.otpAttempts >= 5) { booking.pickUpOtp = ""; booking.pickUpOtpExpires = undefined }
            await booking.save()
            return NextResponse.json({ message: "incorrect otp" }, { status: 400 })
        }
        // otp matched, ride starts now
        booking.bookingStatus = "started"
        // clear otp, cannot use again
        booking.pickUpOtp = ""
        booking.pickUpOtpExpires = undefined
        await booking.save()
        return NextResponse.json({ message: "pickUp otp verified" }, { status: 200 })
    } catch (error) {
        return NextResponse.json({ message: "pick up otp verify error" }, { status: 500 })
    }
}
