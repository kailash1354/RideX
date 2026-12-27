// admin rejects vehicle, reason goes to partner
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

        // reason admin gave
        const {reason}=await req.json()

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

        // reject only from pending
        if(vehicle.status!=="pending"){
            return Response.json(
                {message:"vehicle is not pending review"},
                {status:400}
            )
        }
        if(!reason || !String(reason).trim()){
            return Response.json(
                {message:"rejection reason is required"},
                {status:400}
            )
        }

        // partner must fix and resubmit
        vehicle.status="rejected"
        vehicle.rejectionReason=reason
        await vehicle.save()

   
         return Response.json(
                vehicle,
                {status:200}
            )
    } catch (error) {
         return Response.json(
                {message:"vehicle reject error"},
                {status:500}
            )
    }
    
}