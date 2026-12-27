// partner accepted the ride
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import axios from "axios";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        // booking id comes from url
        const id = (await context.params).id
        await connectDb()
        const booking = await Booking.findById(id)

        // missing, or already answered, do nothing
        if (!booking || booking.bookingStatus !== "requested") {
            return NextResponse.json(
                { message: "invalid" },
                { status: 400 }
            )
        }

        // status goes requested to awaiting_payment
        // user gets 5 minutes to pay now
        booking.bookingStatus="awaiting_payment"
        // save pay deadline, 5 min from now
        booking.paymentDeadline=new Date(Date.now() + 5*60*1000)
        await booking.save()

  // tell user on socket, no need to refresh
  // ping only that user, with new status
  await axios.post(`${process.env.NEXT_PUBLIC_SOCKET_SERVER_URL}/emit`,{
           event:"accept-booking",
           userId:booking.user,
           data:booking.bookingStatus
        })


         return NextResponse.json(
                { success: "true" },
                { status: 200 }
            )
    } catch (error) {
 return NextResponse.json(
                { message: `accept booking error ${error}` },
                { status: 500 }
            )
    }
}