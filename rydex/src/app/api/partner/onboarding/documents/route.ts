// partner uploads aadhar, license and rc here
import { auth } from "@/auth";
import { uploadPrivateDoc } from "@/lib/cloudinary";
import connectDb from "@/lib/db";
import PartnerDocs from "@/models/partnerDocs.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";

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

        // file upload, so formData not json
        const formdata=await req.formData()
        const aadhar=formdata.get("aadhar") as Blob | null
        const license=formdata.get("license") as Blob | null
        const rc=formdata.get("rc") as Blob | null

        // all three docs are must
        if(!aadhar || !license || !rc){
            return Response.json({ message: "all documents are required" }
                , { status: 400 }
            )
        }

        // vehicle step must be done before documents step
        const vehicle=await Vehicle.findOne({owner:user._id})
        if(!vehicle){
            return Response.json({ message: "complete vehicle step first" }
                , { status: 400 }
            )
        }

        // only image or pdf, max 5MB each, check before any upload
        for(const file of [aadhar,license,rc]){
            const name=(file as File).name || ""
            const okType=(file.type||"").startsWith("image/") || file.type==="application/pdf"
                || (!file.type && /\.(png|jpe?g|webp|gif|pdf)$/i.test(name))
            if(!okType || file.size>5*1024*1024){
                return Response.json({ message: "documents must be image or pdf, max 5MB" }
                    , { status: 400 }
                )
            }
        }
        const updatePayload:any={
            status:"pending"
        }

        // docs are private on cloudinary, save url + public id in db
        // public id is later used to make a short signed url
        const docFiles:[string,Blob,string][]=[
            ["aadhar",aadhar,"aadhar"],
            ["license",license,"license"],
            ["rc",rc,"rc"]
        ]
        for(const [name,file,prefix] of docFiles){
            const uploaded=await uploadPrivateDoc(file)
            if(!uploaded){
                return Response.json({ message: `${name} upload failed` }
                , { status: 500 }
            )
            }
            updatePayload[`${prefix}Url`]=uploaded.url
            updatePayload[`${prefix}PublicId`]=uploaded.publicId
            updatePayload[`${prefix}ResourceType`]=uploaded.resourceType
            updatePayload[`${prefix}Format`]=uploaded.format
        }

  // upsert urls, re-upload replaces old
  const partnerDocs= await PartnerDocs.findOneAndUpdate(
        {owner:user._id},
        {$set:updatePayload},
        {upsert:true,new:true}
    )

    // move forward only, re-upload never pushes steps back
    if(user.partnerOnBoardingSteps<2){
        user.partnerOnBoardingSteps=2
    }
    // back to pending for admin review, unless already approved
    if(user.partnerStatus!=="approved"){
        user.partnerStatus="pending"
    }
    
    await user.save()

 return Response.json(
              partnerDocs , { status: 201 }
            )

    } catch (error) {
       
 return Response.json(
             {message:"partner docs error"} , { status: 500 }
            )
    }
}

