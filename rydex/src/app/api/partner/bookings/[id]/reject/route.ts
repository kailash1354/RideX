// partner rejected the ride
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import axios from "axios";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

// POST only, reject changes data so GET is wrong
export async function POST(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        // only a logged-in partner can reject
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
        // double tap, already rejected, say ok again
        if (booking.bookingStatus === "rejected") {
            return NextResponse.json({ success: true }, { status: 200 })
        }
        // not pending anymore, do nothing
        if (booking.bookingStatus !== "requested") {
            return NextResponse.json({ message: "invalid" }, { status: 400 })
        }
        // status goes requested to rejected
        booking.bookingStatus = "rejected"
        await booking.save()
        // tell user on socket right away
        // socket down should not fail the reject
        try {
            await axios.post(`${process.env.NEXT_PUBLIC_SOCKET_SERVER_URL}/emit`, {
                event: "reject-booking",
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
            // ping failed, reject is still saved
        }
        return NextResponse.json({ success: true }, { status: 200 })
    } catch (error) {
        return NextResponse.json(
            { message: "reject booking failed" },
            { status: 500 }
        )
    }
}
