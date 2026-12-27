'use client'
// live ride screen, map with details panel
import { BookingStatus, IBooking, PaymentStatus } from '@/models/booking.model'
import axios from 'axios'
import React, { useEffect, useState } from 'react'
import { motion } from "motion/react"
import { Car, ChevronUp, Zap } from 'lucide-react'
import dynamic from 'next/dynamic'
// leaflet needs the browser, so no ssr
const LiveRideMap=dynamic(() => import("@/components/LiveRideMap"), { ssr: false })
import PanelContent from '@/components/PanelContent'
import { useParams, useRouter } from 'next/navigation'
import { getSocket } from '@/lib/socket'
import CompletedScreen from '@/components/CompletedScreen'


// booking status to map mode
const MAP_STATUS: Record<BookingStatus, "arriving" | "ongoing" | "completed"> = {
    idle: "arriving",
    requested: "arriving",
    awaiting_payment: "arriving",
    confirmed: "arriving",
    started: "ongoing",
    completed: "completed",
    cancelled: "completed",
    rejected: "completed",
    expired: "completed",
};

// heading text for each status
const STATUS_LABEL: Record<BookingStatus, { label: string; sublabel: string; dot: string }> = {
    idle: { label: "Awaiting Confirmation", sublabel: "Booking is being processed", dot: "bg-amber-400" },
    requested: { label: "Awaiting Confirmation", sublabel: "Booking is being processed", dot: "bg-amber-400" },
    awaiting_payment: { label: "Payment Pending", sublabel: "Customer payment is pending", dot: "bg-purple-400" },
    confirmed: { label: "Heading to Pickup", sublabel: "Drive to the pickup location", dot: "bg-amber-400" },
    started: { label: "Ride in Progress", sublabel: "Heading to drop location", dot: "bg-emerald-400" },
    completed: { label: "Ride Completed", sublabel: "Trip has ended successfully", dot: "bg-zinc-400" },
    cancelled: { label: "Ride Cancelled", sublabel: "This ride was cancelled", dot: "bg-red-400" },
    rejected: { label: "Ride Rejected", sublabel: "Ride was rejected", dot: "bg-red-400" },
    expired: { label: "Request Expired", sublabel: "Booking timed out", dot: "bg-orange-400" },
};


// payment badge text and color
const PAYMENT_BADGE: Record<PaymentStatus, { label: string; cls: string }> = {
    pending: { label: "Pending", cls: "bg-amber-100 text-amber-700" },
    paid: { label: "Paid", cls: "bg-emerald-100 text-emerald-700" },
    cash: { label: "Cash", cls: "bg-zinc-100 text-zinc-700" },
    failed: { label: "Failed", cls: "bg-red-100 text-red-700" },
};

function page() {
    // booking data and loading state
    const [booking, setBooking] = useState<IBooking | null>(null)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    // driver, pickup and drop map points
    const [driverPos, setDriverPos] = useState<[number, number] | null>(null)
    const [pickUpPos, setPickUpPos] = useState<[number, number] | null>(null)
    const [dropPos, setDropPos] = useState<[number, number] | null>(null)
    // distance and ETA for pickup and drop
    const [distanceToPickUp, setDistanceToPickUp] = useState(0)
    const [distanceToDrop, setDistanceToDrop] = useState(0)
    const [etaToPickUp, setEtaToPickUp] = useState(0)
    const [etaToDrop, setEtaToDrop] = useState(0)
    // ride status, chat and panel open state
    const [status, setStatus] = useState("")
    const [chatOpen, setChatOpen] = useState(false)
    const [expanded, setExpanded] = useState(false)

    // booking id from URL
    const {id}=useParams()
    const router=useRouter()
    // load this booking, then poll status every 5 seconds
    // no socket event for status change, so polling keeps screen live:
    // confirmed -> started -> completed shows without refresh
    useEffect(() => {
        let timer: ReturnType<typeof setInterval> | undefined
        async function fetch(first = false) {
            if (first) setLoading(true)
            try {
                // get this booking from backend
                const { data } = await axios.post("/api/user/active-ride",{
                    bookingId:id
                })
                if (!data || typeof data !== "object") return
                setBooking(data)
                setStatus(data.bookingStatus)
                // coordinates flip to lat, lon for map
                const pick = data.pickUpLocation?.coordinates
                const drop = data.dropLocation?.coordinates
                if (pick?.length >= 2) setPickUpPos([pick[1], pick[0]])
                if (drop?.length >= 2) setDropPos([drop[1], drop[0]])
                // ride is over, stop polling
                if (["completed", "cancelled", "rejected", "expired"].includes(data.bookingStatus) && timer) {
                    clearInterval(timer)
                }
            } catch (error: any) {
                if (first) setLoadError(true)
            } finally {
                if (first) setLoading(false)
            }
        }
        fetch(true)
        timer = setInterval(() => fetch(), 5000)
        // stop polling when page closes
        return () => { if (timer) clearInterval(timer) }
    }, [id])

    const onChatToggle = () => {
        setChatOpen(prev => !prev)
    }

    // join this ride room, driver location comes live
    useEffect(() => {
       const socket=getSocket()
        // join room now and re-join after reconnect, rooms die on disconnect
        const join=()=>socket.emit("join-ride",id)
        join()
        socket.on("connect",join)
        // driver point moves live on map
        // named handler, cleanup removes only this listener
        const onDriverLocation = ({latitude,longitude}:any)=>{
            if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
                setDriverPos([latitude,longitude])
            }
        }
        socket.on("driver-location",onDriverLocation)
       // stop listening when page closes
       return ()=>{
        socket.off("driver-location",onDriverLocation)
        socket.off("connect",join)
        socket.emit("leave-ride",id)
       }
    }, [id])


    // loading screen till booking loads
    if (loading) {
        return (
            <div className='h-screen w-full bg-zinc-950 flex items-center justify-center'>
                <div className='flex flex-col items-center gap-4'>
                    <div className='w-12 h-12 rounded-full border-2 border-white/20 border-t-white animate-spin' />
                    <p className='text-white/40 text-sm tracking-widest uppercase font-medium'>Loading Ride...</p>
                </div>
            </div>)
    }

     // ride done, show the completed screen
     if(status==="completed" && booking){
            return (
                <CompletedScreen booking={booking} role='user'/>
            )
        }

    // booking not found / load failed: clear screen, not a fake map
    if (!booking && !loading) {
        return (
            <div className='h-screen w-full bg-zinc-100 flex items-center justify-center px-4'>
                <div className='bg-white rounded-3xl border border-zinc-200 p-8 text-center max-w-md'>
                    <h1 className='text-2xl font-black text-zinc-900 mb-2'>{loadError ? "Could not load ride" : "Ride not found"}</h1>
                    <p className='text-zinc-500 text-sm mb-6'>This ride may have ended or the link is wrong.</p>
                    <button onClick={()=>router.push("/user/bookings")} className='bg-zinc-900 text-white font-bold text-sm px-6 py-3 rounded-2xl'>My Bookings</button>
                </div>
            </div>)
    }
    // pick labels and numbers for this status
    const cfg = STATUS_LABEL[booking?.bookingStatus as BookingStatus] ?? STATUS_LABEL.confirmed
    // chat only while driver is coming
    const isActive = ["confirmed", "started"].includes(status)
    const canChat = booking?.bookingStatus === "confirmed" || booking?.bookingStatus === "started"
    // ETA to pickup first, then to drop
    const displayEta = status === "confirmed" ? etaToPickUp : etaToDrop
    const displayDistance = status === "confirmed" ? distanceToPickUp : distanceToDrop
    const paymentStatus = PAYMENT_BADGE[booking?.paymentStatus as PaymentStatus] ?? PAYMENT_BADGE.pending
    const panelProps = { isActive, displayDistance, displayEta, cfg, status, booking, paymentStatus, canChat, chatOpen, onChatToggle, currentRole: "user" }
    return (
        <div className='h-screen w-full bg-zinc-100 flex flex-col lg:flex-row overflow-hidden'>
            {/* live map side */}
            <div className='relative flex-1 h-full z-0'>
                <LiveRideMap
                    driverLocation={driverPos}
                    pickUpLocation={pickUpPos}
                    dropLocation={dropPos}
                    mapStatus={MAP_STATUS[booking?.bookingStatus as BookingStatus] ?? "arriving"}
                    // map sends distance and ETA back
                    onStats={({ distanceToPickUp, etaToPickUp, distanceToDrop, etaToDrop }) => {
                        setDistanceToPickUp(distanceToPickUp)
                        setEtaToPickUp(etaToPickUp)
                        setDistanceToDrop(distanceToDrop)
                        setEtaToDrop(etaToDrop)
                    }}
                />

                {/* status pill on top of map */}
                <motion.div
                    initial={{ opacity: 0, y: -16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3, duration: 0.5 }}
                    className="absolute top-4 left-1/2 -translate-x-1/2 z-[500] pointer-events-none"
                >
                    <div className='flex items-center gap-2 bg-white/95 backdrop-blur-sm px-4 py-2 rounded-full shadow-lg border border-zinc-100'>
                        <span className={`w-2 h-2 rounded-full ${cfg.dot} animate-pulse`} />
                        <span className='text-xs font-semibold tracking-wide text-zinc-900'>{cfg.label}</span>
                    </div>
                </motion.div>



            </div>

            {/* side panel on desktop */}
            <motion.div
                initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="hidden lg:flex w-[420px] xl:w-[460px] bg-white border-l border-zinc-100 flex-col overflow-hidden"
            >
                {/* panel heading with ETA */}
                <div className='bg-zinc-950 px-6 py-5 flex-shrink-0'>
                    <p className='text-zinc-500 text-[10px] tracking-[0.2em] uppercase font-semibold mb-1'>User Panel</p>

                    <div className='flex items-center justify-between'>
                        <h1 className='text-white text-xl font-bold'>Active Ride</h1>
                        {isActive && (
                            <div className='flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full'>
                                <Zap size={12} className="text-amber-400" />
                                <span className='text-white text-xs font-semibold'>{Math.round(displayEta)} min</span>
                            </div>
                        )}

                    </div>
                </div>
                {/* driver, OTP, chat panel content */}
                <div className='flex-1 flex flex-col overflow-hidden'>
                    <div className='flex-1 overflow-y-auto scrollbar-hide'>
                        <PanelContent {...panelProps} />
                    </div>


                </div>
            </motion.div>

            {/* bottom sheet on mobile */}
            <div className='lg:hidden fixed bottom-0 left-0 right-0 z-20 pointer-events-none'>
                <motion.div
                    className="bg-white rounded-t-3xl shadow-2xl pointer-events-auto overflow-hidden flex flex-col"
                    animate={{ height: expanded ? "82vh" : 142 }}
                    transition={{ type: "spring", stiffness: 320, damping: 38 }}
                >
                    {/* tap header to expand sheet */}
                    <div
                        className='flex-shrink-0 cursor-pointer select-none'
                        onClick={() => setExpanded(p => !p)}

                    >
                        <div className='pt-3 pb-1'>
                            <div className='w-10 h-1 bg-zinc-200 rounded-full mx-auto' />
                        </div>

                        <div className='px-5 py-3 flex items-center justify-between'>
                            <div className='flex items-center gap-3'>
                                <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
                                <div>
                                    <p className='text-sm font-bold text-zinc-900 leading-tight'>{cfg.label}</p>
                                    <p className='text-xs text-zinc-400 leading-tight'>{cfg.sublabel}</p>
                                </div>
                            </div>
                            <div className='flex items-center gap-3'>
                                {isActive && (
                                    <div className='text-right'>
                                        <p className='text-2xl font-black text-zinc-900 leading-none'>{Math.round(displayEta)}</p>
                                        <p className='text-[10px] text-zinc-400 uppercase tracking-wider'>min</p>
                                    </div>
                                )}
                                <motion.div
                                    animate={{ rotate: expanded ? 180 : 0 }} 
                                    transition={{ duration: 0.28 }}
                                    className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center"
                                >
                                    <ChevronUp size={16} className="text-zinc-600"/>

                                </motion.div>
                            </div>
                        </div>
                  <div className='h-px bg-zinc-100 mx-5'/>

                    </div>

                    {/* same panel content on mobile */}
                    <div className='flex-1 overflow-y-auto min-h-0'>
                        <PanelContent {...panelProps}/>
                    </div>

                </motion.div>
            </div>
        </div>
    )
}

export default page