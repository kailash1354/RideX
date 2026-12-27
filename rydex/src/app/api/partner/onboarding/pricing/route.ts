// partner sets his own fare - base, per km, waiting
import { auth } from "@/auth";
import uploadOnCloudinary from "@/lib/cloudinary";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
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

        // pricing opens only after partner approval and video kyc
        if(partner.partnerStatus!=="approved" || partner.videoKycStatus!=="approved"){
            return Response.json({ message: "partner approval and video kyc required first" }
                , { status: 400 }
            )
        }

        // fare is saved on vehicle, so need it first
        const vehicle = await Vehicle.findOne({ owner: partner._id })
        if (!vehicle) {
            return Response.json({ message: "vehicle not found" }
                , { status: 400 }
            )
        }

        // formData because photo comes with fare
        const formData=await req.formData()
        const image=formData.get("image") as File | null
        const baseFare=formData.get("baseFare")
         const pricePerKM=formData.get("pricePerKM")
          const waitingCharge=formData.get("waitingCharge")

          // fares must be real positive numbers, waiting can be zero
          const fares:[string,FormDataEntryValue|null,boolean][]=[
            ["baseFare",baseFare,false],
            ["pricePerKM",pricePerKM,false],
            ["waitingCharge",waitingCharge,true]
          ]
          for(const [name,value,zeroOk] of fares){
            if(value!==null){
                const num=Number(value)
                if(!Number.isFinite(num) || num<0 || (num===0 && !zeroOk)){
                    return Response.json({ message: `invalid ${name}` }
                        , { status: 400 }
                    )
                }
            }
          }

          // both main fares must exist before this step can finish
          const finalBaseFare=baseFare!==null ? Number(baseFare) : vehicle.baseFare
          const finalPricePerKM=pricePerKM!==null ? Number(pricePerKM) : vehicle.pricePerKM
          if(!finalBaseFare || !finalPricePerKM){
            return Response.json({ message: "baseFare and pricePerKM are required" }
                , { status: 400 }
            )
          }

          // vehicle photo - image only, max 5MB
          if(image && image.size>0){
            const okType=(image.type||"").startsWith("image/")
                || (!image.type && /\.(png|jpe?g|webp|gif)$/i.test(image.name || ""))
            if(!okType || image.size>5*1024*1024){
                return Response.json({ message: "vehicle photo must be an image, max 5MB" }
                    , { status: 400 }
                )
            }
          }

          let updated=false

          // vehicle photo also goes to cloudinary
          if(image && image.size>0){
            const imageUrl=await uploadOnCloudinary(image)
            // upload failed - do not save, do not move step
            if(!imageUrl){
                return Response.json({ message: "vehicle photo upload failed" }
                    , { status: 500 }
                )
            }
            vehicle.imageUrl=imageUrl
            updated=true
          }

          // update only fields he sent
          if(baseFare!==null){
            vehicle.baseFare=Number(baseFare)
            updated=true
          }
           if(waitingCharge!==null){
            vehicle.waitingCharge=Number(waitingCharge)
            updated=true
          }
           if(pricePerKM!==null){
            vehicle.pricePerKM=Number(pricePerKM)
            updated=true
          }

          if(updated==false){
              return Response.json({ message: "Nothing to update" }
                , { status: 400 }
            )
          }

          // fare changed, admin will approve again
          vehicle.status="pending"
          vehicle.rejectionReason=undefined
          await vehicle.save()
          // pricing step done, never push steps back
          if(partner.partnerOnBoardingSteps<6){
            partner.partnerOnBoardingSteps=6
          }
          await partner.save()

           return Response.json({ message: "pricing submitted" }
                , { status: 200 }
            )

    } catch (error) {

           return Response.json({ message: "pricing error" }
                , { status: 500 }
            )

    }
}


// get vehicle with current fare
export async function GET(){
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

        const vehicle = await Vehicle.findOne({ owner: partner._id })
        if (!vehicle) {
            return Response.json({ message: "vehicle not found" }
                , { status: 400 }
            )
        }

        return Response.json(vehicle
                , { status: 200 }
            )

    } catch (error) {
         return Response.json({ message: "pricing get error" }
                , { status: 500 }
            )
    }
}