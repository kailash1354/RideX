// partner bank details for his payment
import mongoose from "mongoose"

export interface IPartnerBank{
    owner:mongoose.Types.ObjectId
    accountHolder:string,
    accountNumber:string,
    ifsc:string,
    upi?:string
    status:"not_added" | "added" | "verified",
    createdAt:Date,
    updatedAt:Date

}


const partnerBankSchema=new mongoose.Schema<IPartnerBank>({

    // partner who will get the payout
    owner:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },
    accountHolder:{
        type:String,
        required:true
    },
    // one account number only once
    accountNumber:{
        type:String,
        required:true,
        unique:true
    },
     ifsc:{
        type:String,
        required:true,
        // always save ifsc in capital letters
        uppercase:true
    },
    // upi is extra, bank details are main
    upi:String,
   
   // added first, verified later
   status:{
    type:String,
    enum:["not_added","added","verified"],
    default:"not_added"
   },
 
    

},{timestamps:true})

const PartnerBank=mongoose.models.PartnerBank || mongoose.model("PartnerBank",partnerBankSchema)
export default PartnerBank

