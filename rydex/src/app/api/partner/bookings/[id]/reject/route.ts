// partner rejected the ride
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import axios from "axios";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        // booking id from url
        const id = (await context.params).id
        await connectDb()
        const booking = await Booking.findById(id)

        // not found, or not pending anymore
        if (!booking || booking.bookingStatus !== "requested") {
            return NextResponse.json(
                { message: "invalid" },
                { status: 400 }
            )
        }

        // status goes requested to rejected
        booking.bookingStatus="rejected"
       
        await booking.save()

 // tell user on socket right away
 // user screen shows rejected, no refresh
 await axios.post(`${process.env.NEXT_PUBLIC_SOCKET_SERVER_URL}/emit`,{
           event:"reject-booking",
           userId:booking.user,
           data:booking.bookingStatus
        })

         return NextResponse.json(
                { success: "true" },
                { status: 200 }
            )
    } catch (error) {
 return NextResponse.json(
                { message: `reject booking error ${error}` },
                { status: 500 }
            )
    }
}