// all my bookings, latest first
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { NextRequest, NextResponse } from "next/server";

// my ride history page calls this
export async function GET(req:NextRequest) {
    try {
        await connectDb()
         const session = await auth()
                if (!session || !session.user?.email) {
                    return NextResponse.json({ message: "unauthorized" }
                        , { status: 400 }
                    )
                }

                // get user from session email first
                const user=await User.findOne({email:session.user.email})

          // only my bookings, driver + vehicle filled in
          // -1 sort, new booking first
          const bookings=await Booking.find({user:user?._id}).select("-pickUpOtp -dropOtp -pickUpOtpExpires -dropOtpExpires").populate("user driver vehicle")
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