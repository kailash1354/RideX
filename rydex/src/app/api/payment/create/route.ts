// make a Razorpay order for payment
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import razorpay from "@/lib/razorpay";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import mongoose from "mongoose";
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
        // bad id format, do not hit db with it
        if (!mongoose.Types.ObjectId.isValid(bookingId)) {
            return NextResponse.json({ message: "invalid booking id" }, { status: 400 })
        }
        const me = await User.findOne({ email: session.user.email })
        // fare from db, not from frontend
        const booking = await Booking.findById(bookingId)
        if (!me) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        if (!booking) {
            return NextResponse.json(
                { message: "booking is not found." },
                { status: 404 }
            )
        }
        // only his own booking, not someone else's
        if (booking.user.toString() !== me._id.toString()) {
            return NextResponse.json({ message: "unauthorized" }, { status: 403 })
        }
        // already paid and confirmed, tell frontend to go to ride
        if (booking.bookingStatus === "confirmed" && booking.paymentStatus === "paid") {
            return NextResponse.json({ alreadyPaid: true }, { status: 200 })
        }
        // order made earlier but verify never reached us
        // if Razorpay says paid, money is taken, confirm the ride
        // check this before expiry, paid ride must not expire
        if (booking.bookingStatus === "awaiting_payment" && booking.razorpayOrderId) {
            try {
                const oldOrder: any = await razorpay.orders.fetch(booking.razorpayOrderId)
                if (oldOrder?.status === "paid") {
                    // find the captured payment id for our record
                    try {
                        const payments: any = await razorpay.orders.fetchPayments(booking.razorpayOrderId)
                        const paidOne = payments?.items?.find((p: any) => p.status === "captured")
                        if (paidOne) booking.razorpayPaymentId = paidOne.id
                    } catch (e) { }
                    const adminCommission = booking.fare * 0.10
                    booking.adminCommission = adminCommission
                    booking.partnerAmount = booking.fare - adminCommission
                    booking.paymentStatus = "paid"
                    booking.bookingStatus = "confirmed"
                    await booking.save()
                    return NextResponse.json({ alreadyPaid: true }, { status: 200 })
                }
            } catch (e) {
                // Razorpay check failed, fall through and reuse order below
            }
        }
        // payment time over, do not take money now
        if (booking.bookingStatus === "awaiting_payment" &&
            booking.paymentDeadline && booking.paymentDeadline < new Date()) {
            booking.bookingStatus = "expired"
            await booking.save()
            return NextResponse.json(
                { message: "payment time expired, please book again" },
                { status: 400 }
            )
        }
        // pay only after driver accepted
        // that stage is awaiting_payment
        if (booking.bookingStatus !== "awaiting_payment") {
            return NextResponse.json(
                { message: "invalid" },
                { status: 400 }
            )
        }
        // bad fare in db, Razorpay will reject it anyway
        if (!(booking.fare > 0)) {
            return NextResponse.json({ message: "invalid fare" }, { status: 400 })
        }
        // reuse the same unpaid order, a second order orphans the first payment
        // keyId from server so it always matches the order's key
        if (booking.razorpayOrderId) {
            return NextResponse.json(
                { orderId: booking.razorpayOrderId, amount: Math.round(booking.fare * 100), keyId: process.env.RAZORPAY_KEY_ID },
                { status: 200 }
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
                amount: order.amount,
                keyId: process.env.RAZORPAY_KEY_ID
            },
            { status: 200 }
        )
    } catch (error) {
        return NextResponse.json(
            { message: "payment create error" },
            { status: 500 }
        )
    }
}
