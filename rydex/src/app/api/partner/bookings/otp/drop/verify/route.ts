// check drop otp and finish the ride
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
        // otp user gave at drop point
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
        // drop otp only when ride is started
        if (booking.bookingStatus !== "started") {
            return NextResponse.json({ message: "invalid" }, { status: 400 })
        }
        if (!booking.dropOtp) {
            return NextResponse.json({ message: "drop otp not generated" }, { status: 400 })
        }
        // expired otp should not work
        if (!booking.dropOtpExpires || booking.dropOtpExpires < new Date()) {
            return NextResponse.json({ message: "otp expired" }, { status: 400 })
        }
        if (booking.dropOtp !== String(otp)) {
            booking.otpAttempts = (booking.otpAttempts || 0) + 1
            // 5 wrong tries: otp dies, driver must send a fresh one
            if (booking.otpAttempts >= 5) { booking.dropOtp = ""; booking.dropOtpExpires = undefined }
            await booking.save()
            return NextResponse.json({ message: "incorrect otp" }, { status: 400 })
        }
        // cash ride, split money here - 10% admin, rest partner
        // payment status stays cash, do not mark paid
        if (booking.paymentStatus === "cash") {
            const adminCommission = booking.fare * 0.10
            booking.adminCommission = adminCommission
            booking.partnerAmount = booking.fare - adminCommission
        }
        // online paid stays paid, split was done at payment time
        // any other status stays as it is, not forced to paid
        // otp ok, ride done
        booking.bookingStatus = "completed"
        booking.completedAt = new Date()
        booking.dropOtp = ""
        booking.dropOtpExpires = undefined
        await booking.save()
        return NextResponse.json({ message: "drop otp verified" }, { status: 200 })
    } catch (error) {
        return NextResponse.json({ message: "drop otp verify error" }, { status: 500 })
    }
}
