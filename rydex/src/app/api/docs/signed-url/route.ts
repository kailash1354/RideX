// give a short signed url for one private partner doc
// admin can see any doc, partner can see only his own doc
import { auth } from "@/auth";
import { signedDocUrl } from "@/lib/cloudinary";
import connectDb from "@/lib/db";
import PartnerDocs from "@/models/partnerDocs.model";
import User from "@/models/user.model";
import mongoose from "mongoose";
import { NextRequest } from "next/server";

// field name in url -> field names in db
const docFields:Record<string,{url:string,publicId:string,resourceType:string,format:string}>={
    aadhar:{url:"aadharUrl",publicId:"aadharPublicId",resourceType:"aadharResourceType",format:"aadharFormat"},
    license:{url:"licenseUrl",publicId:"licensePublicId",resourceType:"licenseResourceType",format:"licenseFormat"},
    rc:{url:"rcUrl",publicId:"rcPublicId",resourceType:"rcResourceType",format:"rcFormat"}
}

export async function GET(req:NextRequest) {
    try {
        const session=await auth()
        // login is must, no public access to docs
        if(!session || !session.user?.email){
            return Response.json({message:"unauthorized"},{status:401})
        }

        // which doc record, and which of the three docs
        const docId=req.nextUrl.searchParams.get("docId") || ""
        const field=req.nextUrl.searchParams.get("field") || ""
        const keys=docFields[field]
        if(!mongoose.Types.ObjectId.isValid(docId) || !keys){
            return Response.json({message:"invalid docId or field"},{status:400})
        }

        await connectDb()
        const docs=await PartnerDocs.findById(docId)
        if(!docs){
            return Response.json({message:"document not found"},{status:404})
        }

        // admin sees all, partner sees only his own
        if(session.user.role!=="admin"){
            const user=await User.findOne({email:session.user.email})
            if(!user || String(docs.owner)!==String(user._id)){
                return Response.json({message:"unauthorized"},{status:403})
            }
        }

        const doc:any=docs
        const publicId=doc[keys.publicId]
        const oldUrl=doc[keys.url]

        // new private doc: make signed url on server
        // old public doc: no public id, send old url as it is
        const url=publicId
            ? signedDocUrl(publicId,doc[keys.resourceType],doc[keys.format])
            : oldUrl
        if(!url){
            return Response.json({message:"document not uploaded"},{status:404})
        }

        return Response.json({url},{
            status:200,
            // signed url must not sit in any cache
            headers:{"Cache-Control":"no-store"}
        })
    } catch (error) {
        return Response.json({message:"signed url error"},{status:500})
    }
}
