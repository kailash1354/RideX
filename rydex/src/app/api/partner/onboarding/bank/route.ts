// partner bank details for payout
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import PartnerBank from "@/models/partnerBank.model";
import PartnerDocs from "@/models/partnerDocs.model";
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

       // documents step must be done before bank step
       const partnerDocs=await PartnerDocs.findOne({owner:user._id})
       if(!partnerDocs){
             return Response.json({ message: "complete documents step first" }
                , { status: 400 }
            )
       }

       // ifsc format check, capital letters first
       const cleanIfsc=String(ifsc).trim().toUpperCase()
       if(!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)){
             return Response.json({ message: "invalid IFSC code" }
                , { status: 400 }
            )
       }

       // same account number cannot belong to another partner
       const cleanAccountNumber=String(accountNumber).trim()
       const duplicate=await PartnerBank.findOne({accountNumber:cleanAccountNumber})
       if(duplicate && String(duplicate.owner)!==String(user._id)){
             return Response.json({ message: "account number already registered" }
                , { status: 400 }
            )
       }

       // upsert - update if there, else create new
       const partnerBank=await PartnerBank.findOneAndUpdate(
        {owner:user._id},
        {
            accountHolder,
            accountNumber:cleanAccountNumber,
            ifsc:cleanIfsc,
            upi,
            status:"added"
        },
        {upsert:true,new:true}
    )

    // mobile also saved on user profile
    user.mobileNumber=mobileNumber
    
        // move forward only, never push an approved partner back
        if(user.partnerOnBoardingSteps<3){
            user.partnerOnBoardingSteps=3
        }
        if(user.partnerStatus!=="approved"){
            user.partnerStatus="pending"
        }
    await user.save()

     return Response.json(
        partnerBank
                , { status: 201 }
            )

    } catch (error:any) {
        // duplicate account number slipped past the check above
        if(error?.code===11000){
            return Response.json({ message: "account number already registered" }
                , { status: 400 }
            )
        }
        return Response.json({ message: "partner bank error" }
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
        return Response.json({ message: "get partner bank error" }
                , { status: 500 }
            ) 
    }
}