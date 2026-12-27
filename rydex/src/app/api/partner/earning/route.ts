// partner earning of last 7 days, date wise for chart
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { NextResponse } from "next/server";
// date key in India time, like 2026-12-27
// server time zone should not change the day
function indiaDateKey(d: Date) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(d)
    const get = (t: string) => parts.find(p => p.type === t)?.value
    return `${get("year")}-${get("month")}-${get("day")}`
}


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
        const date=indiaDateKey(new Date(b.createdAt))
        // bad amount should not wipe the whole day
        const amount=Number(b.partnerAmount)
        if(!isFinite(amount)){
            return
        }
        earningMap[date]=(earningMap[date]||0)+amount
       });


       // map to list, chart needs array, oldest day first
       const earnings=Object.entries(earningMap)
       .sort(([a],[b])=>a.localeCompare(b))
       .map(([date,earnings])=>(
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