// only count of pending requests, for badge number
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req:NextRequest) {
    try {
        await connectDb()
        const session = await auth()
        if (!session || !session.user?.email) {
            return NextResponse.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        // find partner by his email
        const partner = await User.findOne({ email: session.user.email })
        if (!partner) {
            return NextResponse.json({ message: "partner not found" }
                , { status: 400 }
            )
        } 

        // count only, do not load full bookings
        // requested = still waiting for his reply
        const count=await Booking.countDocuments({
            driver:partner._id,
            bookingStatus:"requested"
        })
        return NextResponse.json(count,{status:200})
    } catch (error) {
         return NextResponse.json({ message: `fetch pending req count error ${error}` }
                , { status: 500 }
            )
    }
}