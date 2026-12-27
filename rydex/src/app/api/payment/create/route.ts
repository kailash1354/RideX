// make a Razorpay order for payment
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import razorpay from "@/lib/razorpay";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    try {
        // only a logged-in rider can pay
        const session = await auth()
        if (!session?.user?.email || session.user.role !== "user") {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        await connectDb()
        const { bookingId } = await req.json()
        const me = await User.findOne({ email: session.user.email })
        // fare from db, not from frontend
        const booking = await Booking.findById(bookingId)
        if (!me || !booking) {
            return NextResponse.json(
                { message: "booking is not found." },
                { status: 400 }
            )
        }
        // only his own booking, not someone else's
        if (booking.user.toString() !== me._id.toString()) {
            return NextResponse.json({ message: "unauthorized" }, { status: 403 })
        }
        // pay only after driver accepted
        // that stage is awaiting_payment
        if (booking.bookingStatus !== "awaiting_payment") {
            return NextResponse.json(
                { message: "invalid" },
                { status: 400 }
            )
        }
        // Razorpay wants small units, fare x 100, rounded
        const order = await razorpay.orders.create({
            amount: Math.round(booking.fare * 100),
            currency: "INR",
            receipt: booking._id.toString() // receipt ties order to booking
        })
        // save order id, verify must match this exact order
        booking.razorpayOrderId = order.id
        await booking.save()
        // frontend opens Razorpay checkout with this
        return NextResponse.json(
            {
                orderId: order.id,
                amount: order.amount
            },
            { status: 200 }
        )
    } catch (error) {
        return NextResponse.json(
            { message: `payment create error ${error}` },
            { status: 500 }
        )
    }
}
