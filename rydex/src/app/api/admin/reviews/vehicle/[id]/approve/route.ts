// admin approves the vehicle and its pricing
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import mongoose from "mongoose";
import { NextRequest } from "next/server";

export async function POST(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const session = await auth()
        if (!session || !session.user?.email || session.user.role !== "admin") {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        await connectDb()
        const vehicleId=(await context.params).id
        // bad id format, stop here
        if(!mongoose.Types.ObjectId.isValid(vehicleId)){
            return Response.json(
                {message:"invalid vehicle id"},
                {status:400}
            )
        }
        const vehicle=await Vehicle.findById(vehicleId)

        if(!vehicle){
            return Response.json(
                {message:"vehicle not found"},
                {status:400}
            )
        }

        // approve only from pending
        if(vehicle.status!=="pending"){
             return Response.json(
                {message:"vehicle is not pending review"},
                {status:400}
            )
        }
        // pricing must be set before vehicle approval
        if(!vehicle.baseFare || vehicle.baseFare<=0 || !vehicle.pricePerKM || vehicle.pricePerKM<=0){
             return Response.json(
                {message:"vehicle pricing is not set"},
                {status:400}
            )
        }
        // owner must exist before we change anything
        const partner=await User.findById(vehicle.owner)
        if(!partner){
             return Response.json(
                {message:"partner not found"},
                {status:400}
            )
        }

        // partner and video KYC must be approved first, else vehicle
        // shows in search but booking create rejects the driver
        if(partner.partnerStatus!=="approved" || partner.videoKycStatus!=="approved"){
             return Response.json(
                {message:"partner or video KYC is not approved yet"},
                {status:400}
            )
        }
        // admin said yes, vehicle can take rides
        vehicle.status="approved"
        vehicle.rejectionReason=undefined
        await vehicle.save()

        // last onboarding step done, never push steps back
        if(partner.partnerOnBoardingSteps<7){
            partner.partnerOnBoardingSteps=7
            await partner.save()
        }
         return Response.json(
                vehicle,
                {status:200}
            )
    } catch (error) {
         return Response.json(
                {message:"vehicle approve error"},
                {status:500}
            )
    }
    
}