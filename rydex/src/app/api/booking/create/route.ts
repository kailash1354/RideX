// make a new booking, ping the driver
// in: driver, vehicle, pickup, drop, fare
// out: saved booking, status requested
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import axios from "axios";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    try {
        await connectDb()
        // only logged-in user can book
        const session = await auth()
        if (!session?.user?.id) {
            return NextResponse.json(
                { message: "unauthorize" },
                { status: 400 }
            )
        }

        // pickup, drop, fare come from frontend
        const {
            driverId,
            vehicleId,
            pickUpAddress,
            dropAddress,
            pickUpLocation,
            dropLocation,
            fare,
            mobileNumber,
        } = await req.json()


        // driver, vehicle and locations are needed
        if (!driverId || !vehicleId || !pickUpLocation.coordinates || !dropLocation.coordinates) {
            return NextResponse.json(
                { message: "missing required details" },
                { status: 400 }
            )
        }
 const user=await User.findOne({email:session.user.email})
        const driver = await User.findById(driverId)
        if (!driver) {
            return NextResponse.json(
                { message: "driver not found" },
                { status: 400 }
            )
        }

        // one active ride at a time
        const existing = await Booking.findOne({
            user: user._id,
            bookingStatus: {
                $in: ["requested", "awaiting_payment", "confirmed", "started"]
            }
        })
        console.log(existing)

        // already busy, send old booking back
        if (existing) {
            return NextResponse.json(
                existing
            )
        }

        // starts as requested, driver accepts next
        const booking = await Booking.create({
            user:  user._id,
            driver,
            vehicle: vehicleId,
            pickUpAddress,
            dropAddress,

            pickUpLocation,
            dropLocation,

            fare,

            // both numbers saved, they can call each other
            userMobileNumber: mobileNumber,
            driverMobileNumber: driver.mobileNumber,

            bookingStatus: "requested"
        })

        // tell socket server to ping the driver
        await axios.post(`${process.env.NEXT_PUBLIC_SOCKET_SERVER_URL}/emit`,{
           event:"new-booking",
           userId:driverId,
           data:booking
        })


 return NextResponse.json(
                booking,{status:200}
            )


    } catch (error) {
 return NextResponse.json(
               {message:`create booking error ${error}`},
               {status:500}
            )
    }
}