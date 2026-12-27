// admin rejects a partner with a reason
import { auth } from "@/auth"
import connectDb from "@/lib/db"
import PartnerBank from "@/models/partnerBank.model"
import PartnerDocs from "@/models/partnerDocs.model"
import User from "@/models/user.model"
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
        // reason admin typed
        const {rejectionReason}=await req.json()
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

        // reject only from pending, approved partner is not rejected here
        if(partner.partnerStatus!=="pending"){
            return Response.json(
                {message:"partner is not pending review"},
                {status:400}
            )
        }
        if(!rejectionReason || !String(rejectionReason).trim()){
            return Response.json(
                {message:"rejection reason is required"},
                {status:400}
            )
        }



        // save reason so partner knows what went wrong
        partner.partnerStatus="rejected"
       partner.rejectionReason=rejectionReason
        await partner.save()
       
        return Response.json(
           { message:"partner Rejected successfully"},{status:200}
        )

        } catch (error) {
           return Response.json(
           { message:"partner reject error"},{status:500}
        ) 
        }
      

}