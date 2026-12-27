// check pickup otp given to driver
import connectDb from "@/lib/db";
import { sendMail } from "@/lib/sendMail";
import Booking from "@/models/booking.model";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req:NextRequest) {
    try {
        await connectDb()
        // otp partner typed, user told him
        const {bookingId,otp}=await req.json()
        const booking=await Booking.findById(bookingId).populate("user")
        if(!booking){
            return NextResponse.json(
                {message:"booking not found"},
                {status:400}
            )
        }

        if(!booking.pickUpOtp){
             return NextResponse.json(
                {message:"pickup otp not generated"},
                {status:400}
            ) 
        }
         // wrong otp, do not start ride
         if(booking.pickUpOtp!=otp){
             return NextResponse.json(
                {message:"incorrect pickup otp"},
                {status:400}
            ) 
        }
         if(booking.pickUpOtpExpires<new Date()){
             return NextResponse.json(
                {message:"otp expired"},
                {status:400}
            ) 
        }
       
        // otp matched, ride starts now
        booking.bookingStatus="started"
        // clear otp, cannot use again
        booking.pickUpOtp=""
        booking.pickUpOtpExpires=undefined
        await booking.save()

        

        return NextResponse.json(
            {message:"pickUp otp verified"},
            {status:200}
        )
    } catch (error) {
         return NextResponse.json(
            {message:"pick up otp verify error"},
            {status:500}
        )
    }
}