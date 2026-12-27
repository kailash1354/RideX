// upload photos and files to Cloudinary
import { v2 as cloudinary, UploadStream } from 'cloudinary'

// account keys from env
cloudinary.config({ 
  cloud_name:process.env.CLOUDINARY_CLOUD_NAME, 
  api_key: process.env.CLOUDINARY_API_KEY, 
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const uploadOnCloudinary=async (file:Blob):Promise<string | null>=>{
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
      const uploadStream=cloudinary.uploader.upload_stream({
        resource_type:"auto"
      },(error,result)=>{
        if(error){
            reject(error)
        }else{
            // upload done, send back the url
            resolve(result?.secure_url ?? null)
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


export default uploadOnCloudinary