// partner documents, only urls saved here
import mongoose from "mongoose"

export interface IPartnerDocs{
    owner:mongoose.Types.ObjectId
    aadharUrl:string,
    rcUrl:string,
    licenseUrl:string
    status:"approved" | "pending" | "rejected",
    rejectionReason?:string,
    createdAt:Date,
    updatedAt:Date

}


const partnerDocsSchema=new mongoose.Schema<IPartnerDocs>({

    // which partner these docs belong to
    owner:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },
    // cloudinary urls, not the files
    aadharUrl:String,
    rcUrl:String,
    licenseUrl:String,
   
   // admin checks docs, approves or rejects
   status:{
    type:String,
    enum:["approved","rejected","pending"],
    default:"pending"
   },
    // why admin rejected, shown to partner
    rejectionReason:String,
    

},{timestamps:true})

const PartnerDocs=mongoose.models.PartnerDocs || mongoose.model("PartnerDocs",partnerDocsSchema)
export default PartnerDocs

