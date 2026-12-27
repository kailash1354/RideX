// partner asks again for video kyc after rejection
import { auth } from "@/auth"
import connectDb from "@/lib/db"
import User from "@/models/user.model"


export async function GET() {
    try {
          await connectDb()
        const session = await auth()
        if (!session || !session.user?.email) {
            return Response.json({ message: "unauthorized" }
                , { status: 400 }
            )
        }

        const partner = await User.findOne({ email: session.user.email })
        if (!partner) {
            return Response.json({ message: "partner not found" }
                , { status: 400 }
            )
        } 

        // only rejected partner can ask again
        if(partner.videoKycStatus!=="rejected"){
        return Response.json({ message: "you can not send kyc request at this time" }
                , { status: 400 }
            )
        }
        // back to pending, admin will see again
        partner.videoKycStatus="pending"
        // clear old rejection and room
        partner.videoKycRejectionReason=undefined
        partner.videoKycRoomId=undefined
        await partner.save()
         return Response.json({ success: true}
                , { status: 200 }
            )
    } catch (error) {
        return Response.json({ message:`kyc request error ${error}`}
                , { status: 500 }
            )
    }
}