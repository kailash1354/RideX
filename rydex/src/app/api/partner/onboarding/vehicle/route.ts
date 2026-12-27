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

        // admin must never demote themselves by posting a vehicle
        if (user.role === "admin") {
            return Response.json({ message: "admin cannot become partner" }, { status: 403 })
        }
        // vehicle details from form
        const { type, number, vehicleModel } = await req.json()
        if (!type || !number || !vehicleModel) {
            return Response.json({ message: "missing Required details" }
                , { status: 400 }
            )
        }

        if (!["bike","car","loading","truck","auto"].includes(type)) {
            return Response.json(
                { message: "Invalid Vehicle Type" }
                , { status: 400 }
            )
        }
        // clean plate first - capital letters, no spaces
        const vehicleNumber = String(number).toUpperCase().replace(/\s+/g, "")
        if (!VEHICLE_REGEX.test(vehicleNumber)) {
            return Response.json(
                { message: "Invalid Vehicle Number Format" }
                , { status: 400 }
            )
        }
       



        // vehicle already there, update it and send for review again
        let vehicle = await Vehicle.findOne({ owner: user._id })
        if (vehicle) {
            // same plate with another partner?
            const duplicate = await Vehicle.findOne({ number: vehicleNumber })
            if (duplicate && String(duplicate._id) !== String(vehicle._id)) {
                return Response.json(
                    { message: "Vehicle already registered" }
                    , { status: 400 }
                )
            }
            vehicle.type = type
            vehicle.number = vehicleNumber
            vehicle.vehicleModel = vehicleModel
            vehicle.status = "pending"
            await vehicle.save()
             // vehicle goes for review again, approved partner stays approved
             if(user.partnerOnBoardingSteps<1){
                user.partnerOnBoardingSteps=1
             }
             if(user.partnerStatus!=="approved"){
                user.partnerStatus="pending"
             }
             await user.save()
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
        if(user.partnerStatus!=="approved"){
            user.partnerStatus="pending"
        }
        await user.save()


        return Response.json(vehicle, { status: 201 })

    } catch (error:any) {
        // duplicate plate slipped past the check above
        if(error?.code===11000){
            return Response.json({ message: "Vehicle already registered" },
                { status: 400 })
        }
        return Response.json({ message: "vehicle error" },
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
        return Response.json({ message: "get vehicle error" },
            { status: 500 })
    }
}