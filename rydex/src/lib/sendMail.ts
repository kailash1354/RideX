// send mail from Gmail
import nodemailer  from "nodemailer"
// make one transporter, reuse it
const transporter=nodemailer.createTransport({
    service:"gmail",
    auth:{
        user:process.env.EMAIL,
        pass:process.env.PASS
    }
})

// caller gives to, subject and html body
export const sendMail=async (to:string,subject:string,html:string)=>{
await transporter.sendMail({
    from:`"RYDEX" <${process.env.EMAIL}>`,
    to,
    subject,
    html
})
}