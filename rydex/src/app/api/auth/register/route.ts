// register new user, send otp on email
import connectDb from "@/lib/db";
import { sendMail } from "@/lib/sendMail";
import User from "@/models/user.model";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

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
        // one email, one way to write it
        email = email.trim().toLowerCase()
        if (password.length < 6) {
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
        // 6 digit otp, valid for 10 minutes
        const otp=Math.floor(100000+Math.random()*900000).toString()
        const otpExpiresAt=new Date(Date.now()+10*60*1000)


        // never save plain password, hash it first
        const hashedPassword = await bcrypt.hash(password, 10)
        // old unverified user, update and resend otp
        if(user && !user.isEmailVerified){
            user.name=name,
            user.password=hashedPassword,
            user.email=email
           user.otp=otp,
           user.otpExpiresAt=otpExpiresAt
           await user.save()
        }else{
             user = await User.create({
            name, email, password: hashedPassword,otp,otpExpiresAt
        })
        }


        // mail otp, user verifies next
        await sendMail(
            email,
            "Your OTP for Email Verification",
            `<h2>Your Email Verification OTP is <strong>${otp}</strong></h2>`
        )
       

        
        // never send user doc, otp or hash back
        return NextResponse.json(
            { message: "otp sent" },
            { status: 201 }
        )

    } catch (error) {
        return NextResponse.json(
            { message: `register error ${error}` },
            { status: 500 }
        )
    }
}