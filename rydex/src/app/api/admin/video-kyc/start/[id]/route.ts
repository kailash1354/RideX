// admin starts video kyc call for a partner
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import mongoose from "mongoose";

import { NextRequest, NextResponse } from "next/server";

export async function POST(
     req: NextRequest,
    context: { params: Promise<{ id: string }>}
) {
    try {
            const session = await auth()
        if (!session || !session.user?.email || session.user.role !== "admin") {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        await connectDb()
        const partnerId=(await context.params).id
        // bad id format, stop here
        if(!mongoose.Types.ObjectId.isValid(partnerId)){
            return Response.json(
                {message:"invalid partner id"},
                {status:400}
            )
        }
        const partner=await User.findById(partnerId)

        if(!partner || partner.role!=="partner"){
            return Response.json(
                {message:"partner not found"},
                {status:400}
            )
        }

        // kyc starts only for approved partner waiting for kyc
        if(partner.partnerStatus!=="approved"
            || !["pending","rejected"].includes(partner.videoKycStatus)){
            return Response.json(
                {message:"partner is not ready for video kyc"},
                {status:400}
            )
        }
 
       // new room id every call, old one will not work
       const roomId=`kyc-${partner._id}-${Date.now()}` 
       partner.videoKycRoomId=roomId
       // call started, status in_progress
       partner.videoKycStatus="in_progress"
       if(partner.partnerOnBoardingSteps<4){
           partner.partnerOnBoardingSteps=4
       }

       await partner.save()

       // admin joins this room
       return NextResponse.json({roomId})
    } catch (error) {
         return NextResponse.json({message:"video kyc start error"},{status:500})
    }
}