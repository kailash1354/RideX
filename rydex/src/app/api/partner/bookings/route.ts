// all bookings of partner, new one first
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    try {
        await connectDb()
        const session = await auth()
        // only a logged-in partner sees his bookings
        if (!session?.user?.email || session.user.role !== "partner") {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        // find this partner by email
        const driver = await User.findOne({ email: session.user.email })
        if (!driver) {
            return NextResponse.json({ message: "partner not found" }, { status: 404 })
        }
        // only his bookings, not everyone's
        // populate brings full user and vehicle data
        // otp fields never go out in json
        const bookings = await Booking.find({ driver: driver._id })
            .select("-pickUpOtp -dropOtp -pickUpOtpExpires -dropOtpExpires")
            .populate({ path: "user", select: "name mobileNumber" })
            .populate({ path: "driver", select: "name mobileNumber" })
            .populate("vehicle").sort({createdAt:-1}).limit(100)
            // newest booking on top
            .sort({ createdAt: -1 })
        // user or vehicle may be deleted, page needs a name
        // send a simple placeholder instead of null
        const safeBookings = bookings.map(b => {
            const obj: any = b.toObject()
            if (!obj.user) obj.user = { name: "Customer" }
            if (!obj.driver) obj.driver = { name: "Driver" }
            if (!obj.vehicle) obj.vehicle = { type: "", vehicleModel: "Vehicle", number: "" }
            return obj
        })
        return NextResponse.json(safeBookings, { status: 200 })
    } catch (error) {
        return NextResponse.json(
            { message: "get bookings for partner error" },
            { status: 500 }
        )
    }
}
