// cancel booking, only before it is confirmed
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import mongoose from "mongoose";
import axios from "axios";
import { NextRequest, NextResponse } from "next/server";

// POST only, cancel changes data so GET is wrong
export async function POST(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        // only a logged-in rider can cancel
        const session = await auth()
        if (!session?.user?.email || session.user.role !== "user") {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        const id = (await context.params).id
        // bad id format, do not hit db with it
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json({ message: "invalid booking id" }, { status: 400 })
        }
        await connectDb()
        const me = await User.findOne({ email: session.user.email })
        const booking = await Booking.findById(id)
        if (!me) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        if (!booking) {
            return NextResponse.json({ message: "booking not found" }, { status: 404 })
        }
        // only his own booking, not someone else's
        if (booking.user.toString() !== me._id.toString()) {
            return NextResponse.json({ message: "unauthorized" }, { status: 403 })
        }
        // double tap, already cancelled, say ok again
        if (booking.bookingStatus === "cancelled") {
            return NextResponse.json({ success: true }, { status: 200 })
        }
        // confirmed or started ride cannot cancel here
        // requested and awaiting_payment are still safe
        if (booking.bookingStatus !== "requested" && booking.bookingStatus !== "awaiting_payment") {
            return NextResponse.json({ message: "invalid" }, { status: 400 })
        }
        // change status, do not delete booking
        booking.bookingStatus = "cancelled"
        await booking.save()
        // tell driver live, pending list removes it without refresh
        try {
            await axios.post(`${process.env.NEXT_PUBLIC_SOCKET_SERVER_URL}/emit`, {
                event: "cancel-booking",
                userId: booking.driver,
                data: {bookingId: booking._id, status: "cancelled"}
            }, {
                timeout: 4000,
                // prove this ping is from our app, not a stranger
                // header only when secret is set, old way still works
                headers: process.env.SOCKET_SECRET
                    ? { "x-socket-secret": process.env.SOCKET_SECRET }
                    : undefined
            })
        } catch (e) {}
        return NextResponse.json({ success: true }, { status: 200 })
    } catch (error) {
        return NextResponse.json(
            { message: "cancel booking error" },
            { status: 500 }
        )
    }
}
