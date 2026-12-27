// admin sees one vehicle for review
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Vehicle from "@/models/vehicle.model";
import mongoose from "mongoose";
import { NextRequest } from "next/server";

export async function GET(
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
        // owner details too, for admin screen
        const vehicle=await Vehicle.findById(vehicleId).populate("owner")

        if(!vehicle){
            return Response.json(
                {message:"vehicle not found"},
                {status:400}
            )
        }

         return Response.json(
                vehicle,
                {status:200}
            )
    } catch (error) {
         return Response.json(
                {message:"vehicle review get error"},
                {status:500}
            )
    }
    
}