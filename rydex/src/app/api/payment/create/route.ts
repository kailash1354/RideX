// make a Razorpay order for payment
import connectDb from "@/lib/db";
import razorpay from "@/lib/razorpay";
import Booking from "@/models/booking.model";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req:NextRequest) {
    try {
        await connectDb()
        const {bookingId}=await req.json()
        // fare from db, not from frontend
        const booking=await Booking.findById(bookingId)
        if(!booking){
            return NextResponse.json(
                {message:"booking is not found."},
                {status:400}
            )
        }

        // Razorpay wants small units, fare x 100
        const order=await razorpay.orders.create({
            amount:booking.fare*100,
            currency:"INR",
            receipt:booking._id.toString() // receipt ties order to booking
        })
        
        // order ready, now wait for payment
        booking.bookingStatus="awaiting_payment"
        await booking.save()

        // frontend opens Razorpay checkout with this
        return NextResponse.json(
            {
                orderId:order.id,
                amount:order.amount
            }
            ,
            {status:200}
        )

    } catch (error) {
         return NextResponse.json(
            {
                message:`payment create error ${error}`
            }
            ,
            {status:500}
        )

    }
}