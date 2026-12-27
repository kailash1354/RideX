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
        // must be real numbers in range, 0 is a valid coordinate
        if(typeof latitude!=="number"||typeof longitude!=="number"||
            !isFinite(latitude)||!isFinite(longitude)||
            latitude<-90||latitude>90||longitude<-180||longitude>180){
            return NextResponse.json(
                {message:"invalid coordinates"},
                {status:400}
            )
        }
        // type is optional, but if sent it must be a real type
        const types=["bike","car","loading","truck","auto"]
        if(vehicleType!=null&&!types.includes(vehicleType)){
            return NextResponse.json(
                {message:"invalid vehicle type"},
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

        // their approved vehicles, of chosen type if given
        // max 20 results, no need to send a huge list
        const vehicles=await Vehicle.find({
            owner:{$in:partnerIds},
            ...(vehicleType?{type:vehicleType}:{}),
            status:"approved",
            isActive:true
        }).limit(20).lean()

       return NextResponse.json(
                vehicles,
                {status:200}
            ) 


    } catch (error) {
        return NextResponse.json(
                {message:"near by vehicles error"},
                {status:500}
            )
    }
}
