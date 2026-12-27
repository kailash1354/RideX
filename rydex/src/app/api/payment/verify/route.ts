// check payment by matching signature
// in: payment ids + signature, out: confirmed
import connectDb from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto"
import Booking from "@/models/booking.model";
export async function POST(req: NextRequest) {
    try {
        await connectDb()
        const { bookingId, razorpay_payment_id, razorpay_signature, razorpay_order_id } = await req.json()
        // make my signature, match with Razorpay
        const hmac = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!);
        hmac.update(razorpay_order_id + "|" + razorpay_payment_id);
        const generated_signature = hmac.digest("hex");

        // no match, do not trust this payment
        if (generated_signature !== razorpay_signature) {
            return NextResponse.json({ success: false, message: "invalid signature" })
        }
        const booking = await Booking.findById(bookingId)
        if (!booking) {
            return NextResponse.json(
                { success: false, message: "booking is not found." }
            )
        }
        // 10% for platform, rest for partner
        const adminCommission=booking.fare*0.10
        const partnerAmount=booking.fare-adminCommission
        booking.adminCommission=adminCommission
        booking.partnerAmount=partnerAmount
        // signature ok, ride is confirmed
        booking.paymentStatus="paid"
        booking.bookingStatus = "confirmed"
        await booking.save()

         return NextResponse.json(
                { success: true, adminCommission,partnerAmount },
                { status: 200 }
            )



    } catch (error) {
 return NextResponse.json(
                { success: false, message:`verify payment error ${error}`},
                { status: 500 }
            )
    }
}