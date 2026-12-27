// cash chosen, confirm the booking
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

// POST only, confirm changes data so GET is wrong
export async function POST(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        // only a logged-in rider can confirm
        const session = await auth()
        if (!session?.user?.email || session.user.role !== "user") {
            return NextResponse.json(
                { success: false, message: "unauthorized" },
                { status: 401 }
            )
        }
        const bookingId = (await context.params).id
        // bad id format, do not hit db with it
        if (!mongoose.Types.ObjectId.isValid(bookingId)) {
            return NextResponse.json(
                { success: false, message: "invalid booking id" },
                { status: 400 }
            )
        }
        await connectDb()
        const me = await User.findOne({ email: session.user.email })
        const booking = await Booking.findById(bookingId)
        if (!me) {
            return NextResponse.json(
                { success: false, message: "unauthorized" },
                { status: 401 }
            )
        }
        if (!booking) {
            return NextResponse.json(
                { success: false, message: "booking is not found." },
                { status: 404 }
            )
        }
        // only his own booking, not someone else's
        if (booking.user.toString() !== me._id.toString()) {
            return NextResponse.json(
                { success: false, message: "unauthorized" },
                { status: 403 }
            )
        }
        // double tap, already cash confirmed, say ok again
        if (booking.bookingStatus === "confirmed" && booking.paymentStatus === "cash") {
            return NextResponse.json({ success: true }, { status: 200 })
        }
        // payment time over, cash confirm is too late
        if (booking.bookingStatus === "awaiting_payment" &&
            booking.paymentDeadline && booking.paymentDeadline < new Date()) {
            booking.bookingStatus = "expired"
            await booking.save()
            return NextResponse.json(
                { success: false, message: "payment time expired, please book again" },
                { status: 400 }
            )
        }
        // cash confirm only after driver accepted
        // that stage is awaiting_payment
        if (booking.bookingStatus !== "awaiting_payment") {
            return NextResponse.json(
                { success: false, message: "invalid" },
                { status: 400 }
            )
        }
        // skip online pay, cash after ride
        booking.paymentStatus = "cash"
        booking.bookingStatus = "confirmed"
        await booking.save()
        return NextResponse.json({ success: true }, { status: 200 })
    } catch (error) {
        return NextResponse.json(
            { success: false, message: "cash confirm error" },
            { status: 500 }
        )
    }
}
