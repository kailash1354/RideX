// cash chosen, confirm the booking
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
      req: NextRequest,
      context: { params: Promise<{ id: string }> }
){
try {
    await connectDb()
    // booking id comes in the url
    const bookingId=(await context.params).id
     const booking = await Booking.findById(bookingId)
            if (!booking) {
                return NextResponse.json(
                    { success: false, message: "booking is not found." }
                )
            }
         
            // skip online pay, cash after ride
            booking.paymentStatus="cash"
            booking.bookingStatus = "confirmed"
            // save both changes in db
            await booking.save()
    
             return NextResponse.json(
                    { success: true },
                    { status: 200 }
                )
    
} catch (error) {
    return NextResponse.json(
                    { success: false ,message:`cash confirm error ${error}`},
                    { status: 500 }
                )
}
}