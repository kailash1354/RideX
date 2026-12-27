// partner accepted the ride
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import axios from "axios";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

// POST only, accept changes data so GET is wrong
export async function POST(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        // only a logged-in partner can accept
        const session = await auth()
        if (!session?.user?.email || session.user.role !== "partner") {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        const id = (await context.params).id
        if (!mongoose.isValidObjectId(id)) return NextResponse.json({message:"invalid booking id"},{status:400})
        await connectDb()
        const me = await User.findOne({ email: session.user.email })
        const booking = await Booking.findById(id)
        if (!me || !booking) {
            return NextResponse.json({ message: "invalid" }, { status: 400 })
        }
        // only the driver this ride was sent to
        if (booking.driver.toString() !== me._id.toString()) {
            return NextResponse.json({ message: "unauthorized" }, { status: 403 })
        }
        // double tap, already accepted, say ok again
        if (booking.bookingStatus === "awaiting_payment") {
            return NextResponse.json({ success: true }, { status: 200 })
        }
        // already answered some other way, do nothing
        if (booking.bookingStatus !== "requested") {
            return NextResponse.json({ message: "invalid" }, { status: 400 })
        }
        // one live ride at a time, busy driver cannot accept another
        const busy = await Booking.exists({driver: me._id, bookingStatus: {$in:["confirmed","started"]}})
        if (busy) return NextResponse.json({message:"finish your current ride first"},{status:409})
        if (me.partnerStatus !== "approved") return NextResponse.json({message:"partner not approved"},{status:403})
        // status goes requested to awaiting_payment
        // user gets 5 minutes to pay now
        booking.bookingStatus = "awaiting_payment"
        booking.paymentDeadline = new Date(Date.now() + 5 * 60 * 1000)
        await booking.save()
        // tell user on socket, no need to refresh
        // socket down should not fail the accept
        try {
            await axios.post(`${process.env.NEXT_PUBLIC_SOCKET_SERVER_URL}/emit`, {
                event: "accept-booking",
                userId: booking.user,
                data: {bookingId: booking._id, status: booking.bookingStatus}
            }, {
                timeout: 4000,
                // prove this ping is from our app, not a stranger
                // header only when secret is set, old way still works
                headers: process.env.SOCKET_SECRET
                    ? { "x-socket-secret": process.env.SOCKET_SECRET }
                    : undefined
            })
        } catch (e) {
            // ping failed, accept is still saved
        }
        return NextResponse.json({ success: true }, { status: 200 })
    } catch (error) {
        return NextResponse.json(
            { message: "accept booking failed" },
            { status: 500 }
        )
    }
}
