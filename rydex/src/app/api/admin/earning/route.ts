// admin commission of last 7 days, date wise
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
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
        const date=indiaDateKey(new Date(b.createdAt))
        // bad amount should not wipe the whole day
        const amount=Number(b.adminCommission)
        if(!isFinite(amount)){
            return
        }
        earningMap[date]=(earningMap[date]||0)+amount
       });


       // map to array for chart, oldest day first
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
       {message:"admin earning error"},
       {status:500}
       )
    }
}