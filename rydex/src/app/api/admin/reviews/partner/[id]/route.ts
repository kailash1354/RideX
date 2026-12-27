// admin sees one partner full details for review
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import PartnerBank from "@/models/partnerBank.model";
import PartnerDocs from "@/models/partnerDocs.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import mongoose from "mongoose";
import { NextRequest } from "next/server";

export async function GET(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const session = await auth()
        // admin only, partner cannot see this
        if (!session || !session.user?.email || session.user.role !== "admin") {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        await connectDb()
        // partner id from url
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

        // vehicle, docs and bank all in one response
        const vehicle=await Vehicle.findOne({owner:partnerId})
        const documents=await PartnerDocs.findOne({owner:partnerId})
         const bank=await PartnerBank.findOne({owner:partnerId})


         return Response.json(
            {
                partner,
                vehicle:vehicle || null,
                documents:documents || null,
                bank:bank || null
            },
            {status:200}
         )
    } catch (error) {
return Response.json(
                {message:"partner get error"},
                {status:500}
            )
    }
}