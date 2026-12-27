// partner earning of last 7 days, date wise for chart
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { object } from "motion/react-client";
import { NextResponse } from "next/server";

export async function GET() {
    try {
         const session=await auth()
         // need login first
         if (!session?.user?.email) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
         }
        await connectDb()
         // only own earning, by session email
         const driver=await User.findOne({email:session.user.email})
         if (!driver) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
         }
        // start date, 7 days back
        const sevenDaysAgo=new Date()
        sevenDaysAgo.setDate(sevenDaysAgo.getDate()-7)

        // only paid bookings of this driver
        const bookings=await Booking.find({
         driver:driver._id,
          paymentStatus:"paid",
          createdAt:{$gte:sevenDaysAgo}
        }).select("partnerAmount createdAt")

       let earningMap:Record<string,number>={}

       // add each ride money into its date
       bookings.forEach(b => {
        const date=new Date(b.createdAt).toLocaleDateString("en-IN",{
            day:"2-digit",
            month:"short"
        })

        if(!earningMap[date]){
            earningMap[date]=0
        }

        earningMap[date]=earningMap[date]+b.partnerAmount || 0


       });


       // map to list, chart needs array
       const earnings=Object.entries(earningMap).map(([date,earnings])=>(
        {
            date,earnings
        }
       ))

       return NextResponse.json(
       earnings,
       {status:200}
       )

    } catch (error) {
          return NextResponse.json(
       {message:"partner earning error"},
       {status:500}
       )
    }
}