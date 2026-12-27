// all bookings of partner, new one first
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req:NextRequest) {
    try {
        await connectDb()
         const session = await auth()
                // no login, stop here
                if (!session || !session.user?.email) {
                    return NextResponse.json({ message: "unauthorized" }
                        , { status: 400 }
                    )
                }

                // find this partner by email
                const driver=await User.findOne({email:session.user.email})

          // only his bookings, not everyone's
          // populate brings full user and vehicle data
          const bookings=await Booking.find({driver:driver._id}).populate("user driver vehicle")
          // newest booking on top
          .sort({createdAt:-1}) 
          
          return NextResponse.json(
            bookings,
            {status:200}
          )
    } catch (error) {
        return NextResponse.json({ message: `get bookings for partner error ${error}`}
                        , { status: 400 }
                    )
    }
}