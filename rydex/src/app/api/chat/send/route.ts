// save chat message in db
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import ChatMessage from "@/models/chatMessage.model";
import User from "@/models/user.model";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

export async function POST(req: NextRequest) {
    try {
        // only a logged-in person can chat
        const session = await auth()
        if (!session?.user?.email) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        await connectDb()
        const me = await User.findOne({ email: session.user.email })
        if (!me) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        // message is tied to one booking
        // sender from client is ignored, we find it from session
        const { bookingId, text } = await req.json()
        if (!text || typeof text !== "string" || !text.trim() || text.length > 1000) {
            return NextResponse.json({ message: "invalid message" }, { status: 400 })
        }
        if (!mongoose.isValidObjectId(bookingId)) return NextResponse.json({message:"invalid booking id"},{status:400})
        const booking = await Booking.findById(bookingId)
        if (!booking) {
            return NextResponse.json({ message: "booking not found" }, { status: 400 })
        }
        // only this ride's rider or driver can chat
        let sender: "user" | "driver"
        if (booking.user.toString() === me._id.toString()) {
            sender = "user"
        } else if (booking.driver.toString() === me._id.toString()) {
            sender = "driver"
        } else {
            return NextResponse.json({ message: "unauthorized" }, { status: 403 })
        }
        // chat only while ride is live
        if (!["confirmed","started"].includes(booking.bookingStatus)) {
            return NextResponse.json({ message: "chat is closed for this ride" }, { status: 400 })
        }
        const msg = await ChatMessage.create({
            bookingId, sender, text: text.trim()
        })
        return NextResponse.json(msg, { status: 200 })
    } catch (error) {
        return NextResponse.json(
            { message: "could not send message" },
            { status: 500 }
        )
    }
}
