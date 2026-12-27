// make a new booking, ping the driver
// in: driver, vehicle, pickup, drop, fare
// out: saved booking, status requested
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import axios from "axios";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

// straight line distance in km, for fare check
// coordinates are [lng, lat]
function straightKm(a: number[], b: number[]) {
    const toRad = (d: number) => (d * Math.PI) / 180
    const dLat = toRad(b[1] - a[1])
    const dLng = toRad(b[0] - a[0])
    const h = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2
    return 6371 * 2 * Math.asin(Math.sqrt(h))
}

// never send otp fields out in booking json
function withoutOtp(booking: any) {
    const obj = booking.toObject ? booking.toObject() : { ...booking }
    delete obj.pickUpOtp
    delete obj.dropOtp
    delete obj.pickUpOtpExpires
    delete obj.dropOtpExpires
    return obj
}

export async function POST(req: NextRequest) {
    try {
        await connectDb()
        // only logged-in rider can book
        const session = await auth()
        if (!session?.user?.email || session.user.role !== "user") {
            return NextResponse.json(
                { message: "unauthorized" },
                { status: 401 }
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
        if (!driverId || !vehicleId ||
            !Array.isArray(pickUpLocation?.coordinates) ||
            !Array.isArray(dropLocation?.coordinates) ||
            !pickUpAddress || !dropAddress) {
            return NextResponse.json(
                { message: "missing required details" },
                { status: 400 }
            )
        }
        // coordinates must be real numbers in range
        const coords = [...pickUpLocation.coordinates, ...dropLocation.coordinates]
        if (coords.length !== 4 || coords.some((c: any) => typeof c !== "number" || !isFinite(c)) ||
            Math.abs(pickUpLocation.coordinates[0]) > 180 || Math.abs(dropLocation.coordinates[0]) > 180 ||
            Math.abs(pickUpLocation.coordinates[1]) > 90 || Math.abs(dropLocation.coordinates[1]) > 90) {
            return NextResponse.json(
                { message: "invalid location" },
                { status: 400 }
            )
        }

        const user = await User.findOne({ email: session.user.email })
        if (!user) {
            return NextResponse.json(
                { message: "unauthorized" },
                { status: 401 }
            )
        }
        // ids must be real object ids, else db throws
        if (!mongoose.Types.ObjectId.isValid(driverId) ||
            !mongoose.Types.ObjectId.isValid(vehicleId)) {
            return NextResponse.json(
                { message: "invalid driver or vehicle" },
                { status: 400 }
            )
        }
        // rider cannot book his own vehicle
        if (driverId.toString() === user._id.toString()) {
            return NextResponse.json(
                { message: "cannot book your own ride" },
                { status: 400 }
            )
        }

        // driver must be an approved partner, online now
        const driver = await User.findById(driverId)
        if (!driver || driver.role !== "partner" ||
            driver.partnerStatus !== "approved" || !driver.isOnline) {
            return NextResponse.json(
                { message: "driver not available" },
                { status: 400 }
            )
        }

        // vehicle must belong to this driver, approved and active
        const vehicle = await Vehicle.findById(vehicleId)
        if (!vehicle || vehicle.owner.toString() !== driver._id.toString() ||
            vehicle.status !== "approved" || !vehicle.isActive) {
            return NextResponse.json(
                { message: "vehicle not available" },
                { status: 400 }
            )
        }

        // fare check: frontend fare uses road distance from map
        // server does not get road km, so exact recompute is not possible
        // instead check fare is sane for this vehicle and distance
        // road km is more than straight km, allow up to 2.5x straight
        const fareNum = Number(fare)
        if (!isFinite(fareNum) || fareNum <= 0 || fareNum > 100000) {
            return NextResponse.json(
                { message: "invalid fare" },
                { status: 400 }
            )
        }
        if (vehicle.baseFare && vehicle.pricePerKM) {
            const km = straightKm(pickUpLocation.coordinates, dropLocation.coordinates)
            const minFare = Math.round(vehicle.baseFare + vehicle.pricePerKM * km * 0.9)
            const maxFare = Math.round(vehicle.baseFare + vehicle.pricePerKM * km * 2.5) + 50
            if (fareNum < minFare || fareNum > maxFare) {
                return NextResponse.json(
                    { message: "invalid fare" },
                    { status: 400 }
                )
            }
        }

        // one active ride at a time
        const existing = await Booking.findOne({
            user: user._id,
            bookingStatus: {
                $in: ["requested", "awaiting_payment", "confirmed", "started"]
            }
        })
        // payment time over, old booking is dead
        // mark expired, then allow a fresh booking below
        // driver ignored request for 3 minutes: expire, allow fresh booking
        const requestedTooOld = existing && existing.bookingStatus === "requested" &&
            Date.now() - new Date(existing.createdAt).getTime() > 3 * 60 * 1000
        if (existing && ((existing.bookingStatus === "awaiting_payment" &&
            existing.paymentDeadline && existing.paymentDeadline < new Date()) || requestedTooOld)) {
            existing.bookingStatus = "expired"
            await existing.save()
        } else if (existing) {
            // already busy, send old booking back, without otp
            return NextResponse.json(withoutOtp(existing))
        }

        // starts as requested, driver accepts next
        const booking = await Booking.create({
            user: user._id,
            driver: driver._id,
            vehicle: vehicle._id,
            pickUpAddress,
            dropAddress,
            pickUpLocation,
            dropLocation,
            fare: Math.round(fareNum),
            // both numbers saved, they can call each other
            userMobileNumber: mobileNumber || user.mobileNumber || "",
            driverMobileNumber: driver.mobileNumber,
            bookingStatus: "requested"
        })

        // tell socket server to ping the driver
        // socket down should not fail the booking
        try {
            await axios.post(`${process.env.NEXT_PUBLIC_SOCKET_SERVER_URL}/emit`, {
                event: "new-booking",
                userId: driverId,
                data: withoutOtp(booking)
            }, {
                timeout: 4000,
                // prove this ping is from our app, not a stranger
                // header only when secret is set, old way still works
                headers: process.env.SOCKET_SECRET
                    ? { "x-socket-secret": process.env.SOCKET_SECRET }
                    : undefined
            })
        } catch (e) {
            // ping failed, booking is still saved
            // driver will see it in pending requests
        }

        return NextResponse.json(withoutOtp(booking), { status: 200 })
    } catch (error) {
        return NextResponse.json(
            { message: "create booking error" },
            { status: 500 }
        )
    }
}
