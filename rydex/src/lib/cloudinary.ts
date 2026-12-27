// upload photos and files to Cloudinary
import { v2 as cloudinary, UploadStream } from 'cloudinary'

// account keys from env
cloudinary.config({
  cloud_name:process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// what we save in db after an upload
export interface UploadedFile{
  url:string
  publicId:string
  resourceType:string
  format?:string
}

// one upload code for both public photos and private docs
const uploadFile=async (file:Blob,isPrivate:boolean):Promise<UploadedFile | null>=>{
// no file, nothing to upload
if(!file){
    return null
}
// only image or pdf, max 5MB - anything else is refused
const fileName=(file as File).name || ""
const okType=(file.type||"").startsWith("image/")
    || file.type==="application/pdf"
    || (!file.type && /\.(png|jpe?g|webp|gif|pdf)$/i.test(fileName))
if(!okType || file.size>5*1024*1024){
    return null
}
try {
    // turn the file into a buffer first
    const arrayBuffer=await file.arrayBuffer()
    const buffer=Buffer.from(arrayBuffer)

    return new Promise((resolve,reject)=>{
      const uploadStream:UploadStream=cloudinary.uploader.upload_stream({
        resource_type:"auto",
        // private docs: nobody can open them without a signed url
        ...(isPrivate ? {type:"authenticated",folder:"ridex/private-docs"} : {})
      },(error,result)=>{
        if(error){
            reject(error)
        }else if(!result?.secure_url || !result?.public_id){
            resolve(null)
        }else{
            // save url plus public id, signed url is made from public id
            resolve({
              url:result.secure_url,
              publicId:result.public_id,
              resourceType:result.resource_type || "image",
              format:result.format
            })
        }
      })


    // push the buffer, upload starts here
    uploadStream.end(buffer)

    }


)


} catch (error) {
    return null
}
}

// public upload, vehicle photo - url only, same as before
const uploadOnCloudinary=async (file:Blob):Promise<string | null>=>{
  const uploaded=await uploadFile(file,false)
  return uploaded?.url ?? null
}

// private upload, kyc docs - full details for db
export const uploadPrivateDoc=async (file:Blob):Promise<UploadedFile | null>=>{
  return uploadFile(file,true)
}

// short time signed url, only server makes this
export const signedDocUrl=(publicId:string,resourceType?:string,format?:string):string=>{
  return cloudinary.url(publicId,{
    resource_type:resourceType || "image",
    type:"authenticated",
    secure:true,
    sign_url:true,
    ...(format ? {format} : {}),
    // link is for 10 minutes only
    expires_at:Math.floor(Date.now()/1000)+10*60
  })
}

export default uploadOnCloudinary
