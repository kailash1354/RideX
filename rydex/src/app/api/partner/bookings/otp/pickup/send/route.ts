// send pickup otp to user email
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import { sendMail } from "@/lib/sendMail";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

// last otp time per booking, stops otp spam
// simple memory map, resets when server restarts
const otpSentAt = new Map<string, number>()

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
        const { bookingId } = await req.json()
        // one otp per booking per minute
        const lastSent = otpSentAt.get(String(bookingId))
        if (lastSent && Date.now() - lastSent < 60 * 1000) {
            return NextResponse.json(
                { message: "otp already sent, please wait a minute" },
                { status: 429 }
            )
        }
        // need user too, for his email
        if (!mongoose.isValidObjectId(bookingId)) return NextResponse.json({message:"invalid booking id"},{status:400})
        const booking = await Booking.findById(bookingId).populate("user")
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
        // 4 digit otp, valid for 5 minutes
        // crypto random, Math.random is guessable
        const otp = crypto.randomInt(1000, 10000).toString()
        // save otp so verify can match it
        booking.pickUpOtp = otp
        booking.otpAttempts = 0
        booking.pickUpOtpExpires = new Date(Date.now() + 5 * 60 * 1000)
        await booking.save()
        // remember time, next otp only after a minute
        otpSentAt.set(String(bookingId), Date.now())
        // mail otp to user, not partner
        // user record may be deleted, check before use
        if (!booking.user?.email) {
            return NextResponse.json({ message: "customer email not found" }, { status: 400 })
        }
        try {
            await sendMail(booking.user.email, "Your Pickup OTP - RideX",
                `
        <div style="font-family:sans-serif;padding:20px">
          <h2>Ride OTP</h2>
          <p>Your pickup OTP is:</p>
          <h1 style="letter-spacing:6px">${otp}</h1>
          <p>This OTP is valid for 5 minutes.</p>
          <p>Share this OTP with your driver to start the ride.</p>
          <br/>
          <b>RideX</b>
        </div>
        `)
        } catch (mailError) {
            // mail failed: clear otp + cooldown so driver can retry now
            booking.pickUpOtp = ""; booking.pickUpOtpExpires = undefined
            await booking.save()
            otpSentAt.delete(String(bookingId))
            return NextResponse.json({ message: "could not send otp email, try again" }, { status: 502 })
        }
        return NextResponse.json({ message: "pick up otp sent" }, { status: 200 })
    } catch (error) {
        return NextResponse.json({ message: "pickup otp error" }, { status: 500 })
    }
}
