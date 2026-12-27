// admin commission of last 7 days, date wise
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import { object } from "motion/react-client";
import { NextResponse } from "next/server";

export async function GET() {
    try {
        // only admin can see admin earning
        const session = await auth()
        if (!session?.user?.email) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        if (session.user.role !== "admin") {
            return NextResponse.json({ message: "forbidden" }, { status: 403 })
        }
        await connectDb()
         
        const sevenDaysAgo=new Date()
        sevenDaysAgo.setDate(sevenDaysAgo.getDate()-7)

        // only paid rides give commission
        const bookings=await Booking.find({
          paymentStatus:"paid",
          createdAt:{$gte:sevenDaysAgo}
        }).select("adminCommission createdAt")

       // add commission date wise in one map
       let earningMap:Record<string,number>={}

       bookings.forEach(b => {
        const date=new Date(b.createdAt).toLocaleDateString("en-IN",{
            day:"2-digit",
            month:"short"
        })

        if(!earningMap[date]){
            earningMap[date]=0
        }

        earningMap[date]=earningMap[date]+b.adminCommission || 0


       });


       // map to array for chart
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
       {message:"admin earning error"},
       {status:500}
       )
    }
}