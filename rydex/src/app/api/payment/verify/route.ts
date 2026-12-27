// check payment by matching signature
// in: payment ids + signature, out: confirmed
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto"
import mongoose from "mongoose";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";

export async function POST(req: NextRequest) {
    try {
        // only a logged-in rider can verify his payment
        const session = await auth()
        if (!session?.user?.email || session.user.role !== "user") {
            return NextResponse.json(
                { success: false, message: "unauthorized" },
                { status: 401 }
            )
        }
        await connectDb()
        const { bookingId, razorpay_payment_id, razorpay_signature, razorpay_order_id } = await req.json()
        // bad id format, do not hit db with it
        if (!mongoose.Types.ObjectId.isValid(bookingId)) {
            return NextResponse.json(
                { success: false, message: "invalid booking id" },
                { status: 400 }
            )
        }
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
        // all three pieces must come from Razorpay handler
        if (!razorpay_payment_id || !razorpay_signature || !razorpay_order_id) {
            return NextResponse.json(
                { success: false, message: "invalid payment data" },
                { status: 400 }
            )
        }
        // order must be the one we made for this booking
        if (!booking.razorpayOrderId || razorpay_order_id !== booking.razorpayOrderId) {
            return NextResponse.json(
                { success: false, message: "invalid order" },
                { status: 400 }
            )
        }
        // make my signature, match with Razorpay
        const hmac = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!);
        hmac.update(razorpay_order_id + "|" + razorpay_payment_id);
        const generated_signature = hmac.digest("hex");
        // timing safe compare, length guard first
        const a = Buffer.from(generated_signature)
        const b = Buffer.from(String(razorpay_signature || ""))
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
            return NextResponse.json(
                { success: false, message: "invalid signature" },
                { status: 400 }
            )
        }
        // double submit, already paid, say ok, do not mark again
        if (booking.bookingStatus === "confirmed" && booking.paymentStatus === "paid") {
            return NextResponse.json(
                { success: true, adminCommission: booking.adminCommission, partnerAmount: booking.partnerAmount },
                { status: 200 }
            )
        }
        // pay verify only while payment is awaited
        if (booking.bookingStatus !== "awaiting_payment") {
            return NextResponse.json(
                { success: false, message: "invalid" },
                { status: 400 }
            )
        }
        // 10% for platform, rest for partner
        const adminCommission = booking.fare * 0.10
        const partnerAmount = booking.fare - adminCommission
        // signature ok, mark paid in one atomic step
        // condition inside update, so double submit marks paid only once
        const updated = await Booking.findOneAndUpdate(
            { _id: booking._id, bookingStatus: "awaiting_payment", razorpayOrderId: razorpay_order_id },
            {
                paymentStatus: "paid",
                bookingStatus: "confirmed",
                razorpayPaymentId: razorpay_payment_id,
                adminCommission,
                partnerAmount
            },
            { new: true }
        )
        if (!updated) {
            // someone else finished first, check if it was this payment
            const fresh = await Booking.findById(booking._id)
            if (fresh?.bookingStatus === "confirmed" && fresh.paymentStatus === "paid") {
                return NextResponse.json(
                    { success: true, adminCommission: fresh.adminCommission, partnerAmount: fresh.partnerAmount },
                    { status: 200 }
                )
            }
            return NextResponse.json(
                { success: false, message: "invalid" },
                { status: 400 }
            )
        }
        return NextResponse.json(
            { success: true, adminCommission, partnerAmount },
            { status: 200 }
        )
    } catch (error) {
        return NextResponse.json(
            { success: false, message: "verify payment error" },
            { status: 500 }
        )
    }
}
