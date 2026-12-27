// admin ends video kyc - approve or reject
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
    try {
        await connectDb()
        const session = await auth()
        if (!session || !session.user?.email || session.user.role !== "admin") {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        // admin decision after call
        const { roomId, action, reason } = await req.json()
        if (!roomId) {
            return Response.json({ message: "roomId is required" }
                , { status: 400 }
            )
        }

        if (!["approved", "rejected"].includes(action)) {
            return Response.json({ message: "invalid action" }
                , { status: 400 }
            )
        }

        // find partner from the call room id
        const partner = await User.findOne({
            videoKycRoomId: roomId,
            role: "partner"
        })

        if (!partner) {
            return Response.json({ message: "partner not found" }
                , { status: 400 }
            )
        }

        // complete only a call that is actually running
        if(partner.videoKycStatus!=="in_progress"){
            return Response.json({ message: "video kyc is not in progress" }
                , { status: 400 }
            )
        }

        // pass, move to next step
        if (action === "approved") {
            partner.videoKycStatus = "approved"
            partner.videoKycRejectionReason = undefined
            if(partner.partnerOnBoardingSteps<5){
                partner.partnerOnBoardingSteps = 5
            }
        }

        // fail needs a reason
        if (action === "rejected") {
            if (!reason || !String(reason).trim()) {
                return Response.json({ message: "rejection reason is required." }
                    , { status: 400 }
                )
            }
            partner.videoKycStatus = "rejected"
            partner.videoKycRejectionReason = String(reason).trim()
        }

        await partner.save()
        return Response.json({ status: partner.videoKycStatus }
            , { status: 200 }
        )


    } catch (error) {
 return Response.json({ message:"kyc complete error" }
            , { status: 500 }
        )
    }
}