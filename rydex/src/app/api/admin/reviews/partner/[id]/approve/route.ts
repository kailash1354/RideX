// admin approves a partner after checking docs
import { auth } from "@/auth"
import connectDb from "@/lib/db"
import PartnerBank from "@/models/partnerBank.model"
import PartnerDocs from "@/models/partnerDocs.model"
import User from "@/models/user.model"
import Vehicle from "@/models/vehicle.model"
import mongoose from "mongoose"

import { NextRequest } from "next/server"

export async function POST( 
    req: NextRequest,
    context: { params: Promise<{ id: string }>}) {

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

        // approve only from pending, never re-approve or un-reject here
        if(partner.partnerStatus!=="pending"){
             return Response.json(
                {message:"partner is not pending review"},
                {status:400}
            )
        }

        const partnerDocs=await PartnerDocs.findOne({owner:partner._id})
        const partnerBank=await PartnerBank.findOne({owner:partner._id})
        const vehicle=await Vehicle.findOne({owner:partner._id})

        // vehicle, docs or bank missing, cannot approve yet
        if(!vehicle || !partnerDocs || !partnerBank){
            return Response.json(
                {message:"partner did not complete on boarding steps"},
                {status:400}
            )
        }

        // approved, now next step is video kyc
        partner.partnerStatus="approved"
        // start kyc only if not already done or running, never reset it
        if(partner.videoKycStatus==="not_required" || partner.videoKycStatus==="rejected"){
            partner.videoKycStatus="pending"
        }
        if(partner.partnerOnBoardingSteps<4){
            partner.partnerOnBoardingSteps=4
        }
        await partner.save()
        // docs and bank also marked ok
        partnerDocs.status="approved"
        await partnerDocs.save()
        partnerBank.status="verified"
        await partnerBank.save()

        return Response.json(
           { message:"partner approved successfully"},{status:200}
        )

        } catch (error) {
           return Response.json(
           { message:"partner approve error"},{status:500}
        ) 
        }
      

}