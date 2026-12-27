// partner documents, only urls saved here
import mongoose from "mongoose"

export interface IPartnerDocs{
    _id?:mongoose.Types.ObjectId | string
    owner:mongoose.Types.ObjectId
    aadharUrl:string,
    rcUrl:string,
    licenseUrl:string
    // private docs: public id is used to make signed url
    // old docs have no public id, their old url still works
    aadharPublicId?:string,
    rcPublicId?:string,
    licensePublicId?:string,
    aadharResourceType?:string,
    rcResourceType?:string,
    licenseResourceType?:string,
    aadharFormat?:string,
    rcFormat?:string,
    licenseFormat?:string,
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
    // cloudinary public ids for private docs
    aadharPublicId:String,
    rcPublicId:String,
    licensePublicId:String,
    // image or raw, and jpg or pdf - needed for signed url
    aadharResourceType:String,
    rcResourceType:String,
    licenseResourceType:String,
    aadharFormat:String,
    rcFormat:String,
    licenseFormat:String,

   // admin checks docs, approves or rejects
   status:{
    type:String,
    enum:["approved","rejected","pending"],
    default:"pending"
   },
    // why admin rejected, shown to partner
    rejectionReason:String,


},{timestamps:true})

partnerDocsSchema.index({owner:1})

const PartnerDocs=mongoose.models.PartnerDocs || mongoose.model("PartnerDocs",partnerDocsSchema)
export default PartnerDocs
