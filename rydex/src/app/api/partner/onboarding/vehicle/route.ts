// partner adds or updates his vehicle here
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import Vehicle, { IVehicle } from "@/models/vehicle.model";
import { NextRequest } from "next/server";

// check number plate format, like MH12AB1234
const VEHICLE_REGEX = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,2}[0-9]{4}$/;
export async function POST(req: Request) {
    try {
        await connectDb()
        const session = await auth()
        if (!session || !session.user?.email) {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        const user = await User.findOne({ email: session.user.email })
        if (!user) {
            return Response.json({ message: "user not found" }
                , { status: 400 }
            )
        }

        // vehicle details from form
        const { type, number, vehicleModel } = await req.json()
        if (!type || !number || !vehicleModel) {
            return Response.json({ message: "missing Required details" }
                , { status: 400 }
            )
        }

        if (!VEHICLE_REGEX.test(number)) {
            return Response.json(
                { message: "Invalid Vehicle Number Format" }
                , { status: 400 }
            )
        }
        const vehicleNumber = number.toUpperCase()
       



        // vehicle already there, update it and send for review again
        let vehicle = await Vehicle.findOne({ owner: user._id })
        if (vehicle) {
            vehicle.type = type
            vehicle.number = vehicleNumber
            vehicle.vehicleModel = vehicleModel
            vehicle.status = "pending"
            await vehicle.save()
             if(user.partnerOnBoardingSteps<2){
                user.partnerOnBoardingSteps=2
                user.partnerStatus="pending"
                await user.save()
             }else{
                user.partnerOnBoardingSteps=3
                user.partnerStatus="pending"
                await user.save()
             }
            return Response.json(vehicle, { status: 200 })
        }

 // same plate with another partner?
 const duplicate = await Vehicle.findOne({ number: vehicleNumber })
        if (duplicate) {
            return Response.json(
                { message: "Vehicle already registered" }
                , { status: 400 }
            )
        }

        // first time, create new vehicle
        vehicle = await Vehicle.create({
            owner:user._id,
            type,
            number: vehicleNumber,
            vehicleModel
        })


        if (user.partnerOnBoardingSteps < 1) {
            user.partnerOnBoardingSteps = 1
        }
        // now he is partner, but pending approval
        user.role = "partner"
        user.partnerStatus="pending"
        await user.save()


        return Response.json(vehicle, { status: 201 })

    } catch (error) {
        console.log(error)
        return Response.json({ message: `vehicle error ${error}` },
            { status: 500 })
    }
}

// get my vehicle, to prefill form
export async function GET(req:NextRequest){
    try {
         await connectDb()
        const session = await auth()
        if (!session || !session.user?.email) {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        const user = await User.findOne({ email: session.user.email })
        if (!user) {
            return Response.json({ message: "user not found" }
                , { status: 400 }
            )
        }
        let vehicle = await Vehicle.findOne({ owner: user._id })
        if(vehicle){
            return Response.json(vehicle, { status: 200 })
        }else{
            return Response.json({ message: "vehicle not found" }
                , { status: 400 }
            )
        }

    } catch (error) {
        return Response.json({ message: `get vehicle error ${error}` },
            { status: 500 })
    }
}