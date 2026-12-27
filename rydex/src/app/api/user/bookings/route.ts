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
                        , { status: 401 }
                    )
                }

                // get user from session email first
                const user=await User.findOne({email:session.user.email})
                if (!user) {
                    return NextResponse.json({ message: "user not found" }
                        , { status: 404 }
                    )
                }

          // only my bookings, driver + vehicle filled in
          // -1 sort, new booking first
          const bookings=await Booking.find({user:user._id}).select("-pickUpOtp -dropOtp -pickUpOtpExpires -dropOtpExpires")
          .populate({ path: "user", select: "name mobileNumber" })
          .populate({ path: "driver", select: "name mobileNumber" })
          .populate("vehicle").sort({createdAt:-1}).limit(100)
          .sort({createdAt:-1})

          // driver or vehicle may be deleted, page needs a name
          // send a simple placeholder instead of null
          const safeBookings=bookings.map(b=>{
            const obj:any=b.toObject()
            if(!obj.driver) obj.driver={name:"Driver"}
            if(!obj.vehicle) obj.vehicle={type:"",vehicleModel:"Vehicle",number:""}
            if(!obj.user) obj.user={name:"Customer"}
            return obj
          })

          return NextResponse.json(
            safeBookings,
            {status:200}
          )
    } catch (error) {
        return NextResponse.json({ message: "get bookings error" }
                        , { status: 500 }
                    )
    }
}