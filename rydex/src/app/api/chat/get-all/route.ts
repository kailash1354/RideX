// load old chat for this booking
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import ChatMessage from "@/models/chatMessage.model";
import User from "@/models/user.model";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

export async function POST(req: NextRequest) {
    try {
        // only a logged-in person can read chat
        const session = await auth()
        if (!session?.user?.email) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        await connectDb()
        const me = await User.findOne({ email: session.user.email })
        if (!me) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        // chat opens again, reload old messages
        const { bookingId } = await req.json()
        if (!mongoose.isValidObjectId(bookingId)) return NextResponse.json({message:"invalid booking id"},{status:400})
        const booking = await Booking.findById(bookingId)
        if (!booking) {
            return NextResponse.json({ message: "booking not found" }, { status: 400 })
        }
        // only this ride's rider or driver can read it
        if (booking.user.toString() !== me._id.toString() &&
            booking.driver.toString() !== me._id.toString()) {
            return NextResponse.json({ message: "unauthorized" }, { status: 403 })
        }
        // get full chat by booking id, old first
        const msgs = await ChatMessage.find({ bookingId }).sort({ createdAt: -1 }).limit(200)
        msgs.reverse()
        return NextResponse.json(msgs, { status: 200 })
    } catch (error) {
        return NextResponse.json(
            { message: "could not load messages" },
            { status: 500 }
        )
    }
}
