// find online vehicles near pickup
// in: my lat/long + type, out: vehicle list
import connectDb from "@/lib/db";
import { auth } from "@/auth";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req:NextRequest) {
    try {
        const session = await auth()
        if (!session?.user?.email) return NextResponse.json({message:"unauthorized"},{status:401})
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
        if(vehicleType&&!types.includes(vehicleType)){
            return NextResponse.json(
                {message:"invalid vehicle type"},
                {status:400}
            )
        }

        // online approved partners within 25km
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
                    $maxDistance:25000 // in meters, so this is 25km
                }
            }
        })

        // nobody within 25km, fall back to any online approved partner
        // small town demo: one live driver should still show up
        let found=partners
        if(found.length==0){
            found=await User.find({
                role:"partner",
                isOnline:true,
                partnerStatus:"approved"
            }).limit(20)
        }

        // keep only ids, vehicles link by owner id
        const partnerIds=found.map(p=>p._id)

        // nobody near, send empty list not error
        if(partnerIds.length==0){
             return NextResponse.json(
                 [],
                {status:200}
            )
        }

        // busy drivers on a live ride should not show in search
        const busy = await Booking.find({bookingStatus:{$in:["confirmed","started"]}}).select("driver")
        const busyIds = new Set(busy.map(b=>String(b.driver)))
        const freeIds = partnerIds.filter(id=>!busyIds.has(String(id)))
        let vehicles=await Vehicle.find({
            owner:{$in:freeIds},
            ...(vehicleType?{type:vehicleType}:{}),
            status:"approved",
            isActive:true
        }).limit(20).lean()
        // nearby partners have no usable vehicle: fall back to any online partner
        if(vehicles.length===0){
            const anyPartners=await User.find({role:"partner",isOnline:true,partnerStatus:"approved"}).limit(20)
            const anyIds=anyPartners.map(p=>p._id).filter(id=>!busyIds.has(String(id)))
            vehicles=await Vehicle.find({
                owner:{$in:anyIds},
                ...(vehicleType?{type:vehicleType}:{}),
                status:"approved",
                isActive:true
            }).limit(20).lean()
        }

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
