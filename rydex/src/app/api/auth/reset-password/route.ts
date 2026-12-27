// reset password with the otp sent on email
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

// same error for wrong otp, expired otp and unknown email
function invalidOtp() {
    return NextResponse.json(
        { message: "invalid or expired otp" },
        { status: 400 }
    )
}

export async function POST(req: NextRequest) {
    try {
        const { email: rawEmail, otp, password } = await req.json()
        if (typeof rawEmail !== "string" || !otp || typeof password !== "string") {
            return NextResponse.json(
                { message: "email, otp and new password are required" },
                { status: 400 }
            )
        }
        // same password rule as register
        if (password.length < 6 || password.length > 72) {
            return NextResponse.json(
                { message: "password must be at least 6 characters" },
                { status: 400 }
            )
        }
        const email = rawEmail.trim().toLowerCase()

        await connectDb()
        // reset fields are hidden, ask for them here
        const user = await User.findOne({ email }).select("+resetOtp +resetOtpExpiry +resetOtpAttempts")
        if (!user || !user.isEmailVerified) return invalidOtp()

        // expiry check before matching otp
        if (!user.resetOtp || !user.resetOtpExpiry || user.resetOtpExpiry < new Date()) {
            return invalidOtp()
        }

        // saved otp is a hash, hash the typed otp and compare
        const typedHash = crypto.createHash("sha256").update(String(otp).trim()).digest("hex")
        const saved = Buffer.from(user.resetOtp)
        const typed = Buffer.from(typedHash)
        const isMatch = saved.length === typed.length && crypto.timingSafeEqual(saved, typed)
        if (!isMatch) {
            // count wrong tries, 5 wrong tries clears the otp
            user.resetOtpAttempts = (user.resetOtpAttempts || 0) + 1
            if (user.resetOtpAttempts >= 5) {
                user.resetOtp = undefined
                user.resetOtpExpiry = undefined
                user.resetOtpAttempts = 0
            }
            await user.save()
            return invalidOtp()
        }

        // otp matched, save new password hash and clear reset fields
        user.password = await bcrypt.hash(password, 10)
        user.resetOtp = undefined
        user.resetOtpExpiry = undefined
        user.resetOtpAttempts = 0
        await user.save()

        return NextResponse.json(
            { message: "password reset done, please login" },
            { status: 200 }
        )
    } catch (error) {
        console.error("reset password error", error)
        return NextResponse.json(
            { message: "reset password error" },
            { status: 500 }
        )
    }
}
