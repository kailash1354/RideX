// check drop otp and finish the ride
import connectDb from "@/lib/db";
import { sendMail } from "@/lib/sendMail";
import Booking from "@/models/booking.model";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req:NextRequest) {
    try {
        await connectDb()
        // otp user gave at drop point
        const {bookingId,otp}=await req.json()
        const booking=await Booking.findById(bookingId).populate("user")
        if(!booking){
            return NextResponse.json(
                {message:"booking not found"},
                {status:400}
            )
        }

        if(!booking.dropOtp){
             return NextResponse.json(
                {message:"drop otp not generated"},
                {status:400}
            ) 
        }
         // wrong otp, ride stays open
         if(booking.dropOtp!=otp){
             return NextResponse.json(
                {message:"incorrect drop otp"},
                {status:400}
            ) 
        }
         if(booking.dropOtpExpires<new Date()){
             return NextResponse.json(
                {message:"otp expired"},
                {status:400}
            ) 
        }

        // cash ride, so split money here - 10% admin, rest partner
        if(booking.paymentStatus==="cash"){
        const adminCommission=booking.fare*0.10
        const partnerAmount=booking.fare-adminCommission
        booking.adminCommission=adminCommission
        booking.partnerAmount=partnerAmount
        }
       // otp ok, ride done and paid
       booking.paymentStatus="paid"
        booking.bookingStatus="completed"
        booking.dropOtp=""
        booking.dropOtpExpires=undefined
        await booking.save()

        

        return NextResponse.json(
            {message:"drop otp verified"},
            {status:200}
        )
    } catch (error) {
         return NextResponse.json(
            {message:"drop otp verify error"},
            {status:500}
        )
    }
}