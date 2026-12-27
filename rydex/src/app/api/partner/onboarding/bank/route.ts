// partner bank details for payout
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import PartnerBank from "@/models/partnerBank.model";
import User from "@/models/user.model";
import { NextRequest } from "next/server";

export async function POST(req:NextRequest) {
    try {
        await connectDb()
        const session = await auth()
        if (!session || !session.user?.email) {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        const user = await User.findOne({ email: session.user.email })
        if (!user) {
            return Response.json({ message: "user not found" }
                , { status: 400 }
            )
        } 

        // bank details from form, upi optional
        const {accountHolder,accountNumber,upi,ifsc,mobileNumber}=await req.json()
       if(!accountHolder || !accountNumber || !ifsc || !mobileNumber){
             return Response.json({ message: "send all bank details" }
                , { status: 400 }
            )
       }

       // upsert - update if there, else create new
       const partnerBank=await PartnerBank.findOneAndUpdate(
        {owner:user._id},
        {
            accountHolder,
            accountNumber,
            ifsc,
            upi,
            status:"added"
        },
        {upsert:true,new:true}
    )

    // mobile also saved on user profile
    user.mobileNumber=mobileNumber
    
        user.partnerOnBoardingSteps=3
  
    user.partnerStatus="pending"
    await user.save()

     return Response.json(
        partnerBank
                , { status: 201 }
            )

    } catch (error) {
        return Response.json({ message: `partner bank error ${error}` }
                , { status: 500 }
            ) 
    }
}


// get saved bank details for form
export async function GET(req:NextRequest) {
    try {
         await connectDb()
        const session = await auth()
        if (!session || !session.user?.email) {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        const user = await User.findOne({ email: session.user.email })
        if (!user) {
            return Response.json({ message: "user not found" }
                , { status: 400 }
            )
        } 

         const partnerBank=await PartnerBank.findOne({owner:user._id})
         if(partnerBank){
             return Response.json({mobileNumber:user.mobileNumber,partnerBank}
                , { status: 200 }
            )
         }else{
            return  Response.json({ message: "bank details not found" }
                , { status: 400 }
            )
         }
    } catch (error) {
        return Response.json({ message: `get partner bank error ${error}` }
                , { status: 500 }
            ) 
    }
}