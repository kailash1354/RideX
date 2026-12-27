// register new user, send otp on email
import connectDb from "@/lib/db";
import { sendMail } from "@/lib/sendMail";
import User from "@/models/user.model";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

// last otp time per email, stops otp spam
// simple memory map, resets when server restarts
const otpSentAt = new Map<string, number>()

export async function POST(req: NextRequest) {
    try {
        let { name, email, password } = await req.json()
        // email and password must be text
        if (typeof email !== "string" || typeof password !== "string") {
            return NextResponse.json(
                { message: "email and password are required" },
                { status: 400 }
            )
        }
        // name must be sane text, email must look like an email
        if (typeof name !== "string" || !name.trim() || name.trim().length > 80) {
            return NextResponse.json({ message: "please enter your name" }, { status: 400 })
        }
        name = name.trim()
        email = email.trim().toLowerCase()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return NextResponse.json({ message: "please enter a valid email" }, { status: 400 })
        }
        // one otp per email per minute
        const lastSent = otpSentAt.get(email)
        if (lastSent && Date.now() - lastSent < 60 * 1000) {
            return NextResponse.json(
                { message: "otp already sent, please wait a minute" },
                { status: 429 }
            )
        }
        if (password.length < 6 || password.length > 72) {
            return NextResponse.json(
                { message: "password must be at least 6 characters" },
                { status: 400 }
            )
        }
        await connectDb()
        // email already registered?
        let user = await User.findOne({ email })
        if (user && user.isEmailVerified) {
            return NextResponse.json(
                { message: "email already exist!" },
                { status: 400 }
            )
        }
        // unverified user asking again = resend a fresh otp below
        // name and password are never overwritten, so this is safe
        // 6 digit otp, valid for 10 minutes
        // crypto random, Math.random is guessable
        const otp=crypto.randomInt(100000,1000000).toString()
        const otpExpiresAt=new Date(Date.now()+10*60*1000)


        // old unverified user, otp expired, so send a new otp
        // name and password stay as first registered
        // new password is never saved before verification
        if(user && !user.isEmailVerified){
           user.otp=otp,
           user.otpExpiresAt=otpExpiresAt
           await user.save()
        }else{
        // never save plain password, hash it first
        const hashedPassword = await bcrypt.hash(password, 10)
             user = await User.create({
            name, email, password: hashedPassword,otp,otpExpiresAt
        })
        }


        // mail otp, user verifies next
        // remember time, next otp only after a minute
        otpSentAt.set(email, Date.now())
        try {
            await sendMail(
                email,
                "Your OTP for Email Verification",
                `<h2>Your Email Verification OTP is <strong>${otp}</strong></h2>`
            )
        } catch (e) {
            // mail failed, clear otp and cooldown so he can retry at once
            console.error("otp mail failed", e)
            otpSentAt.delete(email)
            user.otpExpiresAt = undefined
            await user.save()
            return NextResponse.json(
                { message: "could not send otp email, please try again" },
                { status: 502 }
            )
        }
       

        
        // never send user doc, otp or hash back
        return NextResponse.json(
            { message: "otp sent" },
            { status: 201 }
        )

    } catch (error) {
        return NextResponse.json(
            { message: "register error" },
            { status: 500 }
        )
    }
}