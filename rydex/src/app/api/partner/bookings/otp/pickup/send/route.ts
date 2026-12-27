// send pickup otp to user email
import connectDb from "@/lib/db";
import { sendMail } from "@/lib/sendMail";
import Booking from "@/models/booking.model";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req:NextRequest) {
    try {
        await connectDb()
        // booking id from partner screen
        const {bookingId}=await req.json()
        // need user too, for his email
        const booking=await Booking.findById(bookingId).populate("user")
        if(!booking){
            return NextResponse.json(
                {message:"booking not found"},
                {status:400}
            )
        }

        // 4 digit otp, valid for 5 minutes
        const otp=Math.floor(1000+Math.random()*9000).toString()
        // save otp so verify can match it
        booking.pickUpOtp=otp
        booking.pickUpOtpExpires=new Date(Date.now()+5*60*1000)
        await booking.save()

        // mail otp to user, not partner
        if(booking.user.email){
            await sendMail(booking.user.email,"Your Pickup OTP - RYDEX", 
                `
        <div style="font-family:sans-serif;padding:20px">
          <h2>Ride OTP</h2>

          <p>Your pickup OTP is:</p>

          <h1 style="letter-spacing:6px">${otp}</h1>

          <p>This OTP is valid for 5 minutes.</p>

          <p>Share this OTP with your driver to start the ride.</p>

          <br/>

          <b>RYDEX</b>
        </div>
        `)
        }

        return NextResponse.json(
            {message:"pick up otp sent"},
            {status:200}
        )
    } catch (error) {
         return NextResponse.json(
            {message:"pick up otp error"},
            {status:500}
        )
    }
}