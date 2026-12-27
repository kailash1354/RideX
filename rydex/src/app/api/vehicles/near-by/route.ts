// find online vehicles near pickup
// in: my lat/long + type, out: vehicle list
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req:NextRequest) {
    try {
        await connectDb()
        const {latitude,longitude,vehicleType}=await req.json()
        if(!latitude||!longitude){
            return NextResponse.json(
                {message:"coordinates not found"},
                {status:400}
            )
        }

        // online approved partners within 10km
        const partners=await User.find({
            role:"partner",
            isOnline:true,
            partnerStatus:"approved",
            location:{
                $near:{
                    $geometry:{
                        type:"Point",
                        coordinates:[longitude,latitude] // longitude first, do not flip it
                    },
                    $maxDistance:10000 // in meters, so this is 10km
                }
            }
        })

        // keep only ids, vehicles link by owner id
        const partnerIds=partners.map(p=>p._id)

        // nobody near, send empty list not error
        if(partnerIds.length==0){
             return NextResponse.json(
                 [],
                {status:200}
            )
        }

        // their approved vehicles of chosen type
        const vehicles=await Vehicle.find({
            owner:{$in:partnerIds},
            type:vehicleType,
            status:"approved",
            isActive:true
        }).lean()

       return NextResponse.json(
                vehicles,
                {status:200}
            ) 


    } catch (error) {
        return NextResponse.json(
                {message:`near by vehicles error ${error}`},
                {status:500}
            )
    }
}
