// partner earning of last 7 days, date wise for chart
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { NextResponse } from "next/server";

// date key in India time, like 2026-12-27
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
        const session = await auth()
        if (!session?.user?.email) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        await connectDb()
        const driver = await User.findOne({ email: session.user.email })
        if (!driver) {
            return NextResponse.json({ message: "unauthorized" }, { status: 401 })
        }
        const sevenDaysAgo = new Date()
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

        // completed rides only, cash counts too, not just online paid
        const bookings = await Booking.find({
            driver: driver._id,
            bookingStatus: "completed",
            paymentStatus: { $in: ["paid", "cash"] },
            createdAt: { $gte: sevenDaysAgo }
        }).select("partnerAmount createdAt completedAt")

        const earningMap: Record<string, number> = {}
        bookings.forEach(b => {
            const date = indiaDateKey(new Date((b as any).completedAt || b.createdAt))
            const amount = Number(b.partnerAmount)
            if (!isFinite(amount)) return
            earningMap[date] = (earningMap[date] || 0) + amount
        })

        // exactly 7 days, empty days show 0, today is last
        const earnings = []
        for (let i = 6; i >= 0; i--) {
            const d = new Date(); d.setDate(d.getDate() - i)
            const key = indiaDateKey(d)
            earnings.push({ date: key, earnings: earningMap[key] || 0 })
        }
        return NextResponse.json(earnings, { status: 200 })
    } catch (error) {
        return NextResponse.json({ message: "partner earning error" }, { status: 500 })
    }
}
