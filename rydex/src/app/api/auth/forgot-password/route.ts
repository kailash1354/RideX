// forgot password, send reset otp on email
import connectDb from "@/lib/db";
import { sendMail } from "@/lib/sendMail";
import User from "@/models/user.model";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

// last reset otp time per email, stops otp spam
// simple memory map, resets when server restarts
const otpSentAt = new Map<string, number>()

// same reply every time, so nobody can guess registered emails
function genericReply() {
    return NextResponse.json(
        { message: "if this email is registered, an otp has been sent" },
        { status: 200 }
    )
}

export async function POST(req: NextRequest) {
    try {
        const { email: rawEmail } = await req.json()
        if (typeof rawEmail !== "string") return genericReply()
        const email = rawEmail.trim().toLowerCase()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return genericReply()

        // one otp per email per minute, old otp still works
        const lastSent = otpSentAt.get(email)
        if (lastSent && Date.now() - lastSent < 60 * 1000) return genericReply()

        await connectDb()
        // only verified users can reset password
        const user = await User.findOne({ email })
        if (!user || !user.isEmailVerified) return genericReply()

        // 6 digit otp, valid for 10 minutes
        // crypto random, Math.random is guessable
        const otp = crypto.randomInt(100000, 1000000).toString()
        // save only hash, plain otp goes in email only
        user.resetOtp = crypto.createHash("sha256").update(otp).digest("hex")
        user.resetOtpExpiry = new Date(Date.now() + 10 * 60 * 1000)
        user.resetOtpAttempts = 0
        await user.save()

        // remember time, next otp only after a minute
        otpSentAt.set(email, Date.now())
        try {
            await sendMail(
                email,
                "Your OTP for Password Reset",
                `<h2>Your Password Reset OTP is <strong>${otp}</strong></h2><p>It is valid for 10 minutes. If you did not ask for this, ignore this email.</p>`
            )
        } catch (e) {
            // mail failed, clear otp and cooldown so he can retry at once
            // reply stays generic, real reason only in server log
            console.error("reset otp mail failed", e)
            otpSentAt.delete(email)
            user.resetOtp = undefined
            user.resetOtpExpiry = undefined
            user.resetOtpAttempts = 0
            await user.save()
        }

        return genericReply()
    } catch (error) {
        // even on error, same reply, log reason on server
        console.error("forgot password error", error)
        return genericReply()
    }
}
