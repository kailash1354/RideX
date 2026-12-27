// load old chat for this booking
import connectDb from "@/lib/db";
import ChatMessage from "@/models/chatMessage.model";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req:NextRequest) {
    try {
        await connectDb()
        // chat opens again, reload old messages
        const {bookingId}=await req.json()
        // get full chat by booking id
        const msgs=await ChatMessage.find({
            bookingId
        })
        return NextResponse.json(
            msgs,
            {status:200}
        )
    } catch (error) {
          return NextResponse.json(
            {message:`get all messages error ${error}`},
            {status:500}
        )
    }
}