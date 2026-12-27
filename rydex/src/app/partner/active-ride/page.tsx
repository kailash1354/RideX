'use client'
// partner's live ride - map, pickup OTP starts, drop OTP ends
import { BookingStatus, IBooking, PaymentStatus } from '@/models/booking.model'
import axios from 'axios'
import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from "motion/react"
import { ArrowRight, Car, ChevronUp, KeyRound, MapPin, Navigation, Zap } from 'lucide-react'

import dynamic from 'next/dynamic'
// map needs browser, so load it with ssr off
const LiveRideMap=dynamic(() => import("@/components/LiveRideMap"), { ssr: false })

import PanelContent from '@/components/PanelContent'
import { getSocket } from '@/lib/socket'
import CompletedScreen from '@/components/CompletedScreen'
import { useRouter } from 'next/navigation'


// many booking statuses mapped to 3 map modes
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

// words + dot colour driver sees for each ride status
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


// small payment pill - pending, paid, cash or failed
const PAYMENT_BADGE: Record<PaymentStatus, { label: string; cls: string }> = {
    pending: { label: "Pending", cls: "bg-amber-100 text-amber-700" },
    paid: { label: "Paid", cls: "bg-emerald-100 text-emerald-700" },
    cash: { label: "Cash", cls: "bg-zinc-100 text-zinc-700" },
    failed: { label: "Failed", cls: "bg-red-100 text-red-700" },
};

function page() {
    // the one ride driver is doing right now
    const [booking, setBooking] = useState<IBooking | null>(null)
    const [loading, setLoading] = useState(true)
    // three pins on map - driver, pickup, drop
    const [driverPos, setDriverPos] = useState<[number, number] | null>(null)
    const [pickUpPos, setPickUpPos] = useState<[number, number] | null>(null)
    const [dropPos, setDropPos] = useState<[number, number] | null>(null)
    // distance + time, map keeps updating these
    const [distanceToPickUp, setDistanceToPickUp] = useState(0)
    const [distanceToDrop, setDistanceToDrop] = useState(0)
    const [etaToPickUp, setEtaToPickUp] = useState(0)
    const [etaToDrop, setEtaToDrop] = useState(0)
    // local copy of ride status, drives which button shows
    const [status, setStatus] = useState("")
    // chat panel + mobile sheet open or closed
    const [chatOpen, setChatOpen] = useState(false)
    const [expanded, setExpanded] = useState(false)
      
    /* pickup OTP */

    // otpMode = otp box open, otp = what driver typed
    const [otpMode, setOtpMode] = useState(false);
    const [otp, setOtp] = useState("");
    const [loadingOtp, setLoadingOtp] = useState(false);
    const [otpVerified, setOtpVerified] = useState(false);
    const [otpError, setOtpError] = useState("");

    /* Drop OTP */
    // same idea at drop, separate so they don't mix
    const [dropOtpMode, setDropOtpMode] = useState(false);
    const [dropOtp, setDropOtp] = useState("");
    const [loadingDropOtp, setLoadingDropOtp] = useState(false);
    const [dropOtpError, setDropOtpError] = useState("");
 const router=useRouter()
    // reached pickup - send OTP to customer, enter it here
    const [sendingOtp, setSendingOtp] = useState(false)
    const handleSendPickUpOtp = async () => {
        if (sendingOtp) return
        setSendingOtp(true); setOtpError("")
        try {
            await axios.post("/api/partner/bookings/otp/pickup/send", { bookingId: booking?._id })
            setOtpMode(true)
        } catch (error: any) {
            // 429 = otp already sent, still open the box so driver can type it
            if (error?.response?.status === 429) setOtpMode(true)
            setOtpError(error?.response?.data?.message || "Could not send OTP, try again")
            setOtpMode(true)
        } finally { setSendingOtp(false) }
    }
    // reached drop - same flow, otp goes to customer
    const handleSendDropOtp = async () => {
        if (sendingOtp) return
        setSendingOtp(true); setDropOtpError("")
        try {
            await axios.post("/api/partner/bookings/otp/drop/send", { bookingId: booking?._id })
            setDropOtpMode(true)
        } catch (error:any) {
            if (error?.response?.status === 429) setDropOtpMode(true)
            setDropOtpError(error?.response?.data?.message || "Could not send OTP, try again")
            setDropOtpMode(true)
        } finally { setSendingOtp(false) }
    }
    // correct OTP starts the ride
    const handleVerifyPickUpOtp = async () => {
        setLoadingOtp(true)
        try {
            const { data } = await axios.post("/api/partner/bookings/otp/pickup/verify", { bookingId: booking?._id, otp })
           // server said ok - close box, ride is started now
           setOtpVerified(true)
           setLoadingOtp(false)
           setOtpMode(false)
            setStatus("started")
           setBooking(prev=>prev?{...prev,bookingStatus:"started"}:prev)
        } catch (error:any) {
              setLoadingOtp(false)
            // wrong otp - keep box open, show why
            setOtpError(error?.response?.data?.message ?? "Verification failed")
        }
    }
    // drop OTP verified means ride completed
    const handleVerifyDropOtp = async () => {
        setLoadingDropOtp(true)
        try {
            const { data } = await axios.post("/api/partner/bookings/otp/drop/verify", { bookingId: booking?._id, otp:dropOtp })
            setLoadingDropOtp(false)
            setDropOtpMode(false)
            setStatus("completed")
            setBooking(prev=>prev?{...prev,bookingStatus:"completed"}:prev)
        } catch (error:any) {
              setLoadingDropOtp(false)
            // wrong drop otp, ride stays started
            setDropOtpError(error?.response?.data?.message ?? "Verification failed")
        }
    }

    // load my active ride; coords come [lng, lat], map wants [lat, lng]
    // then poll every 5 seconds, status can change from customer side
    useEffect(() => {
        let timer: ReturnType<typeof setInterval> | undefined
        async function fetch(first = false) {
            if (first) setLoading(true)
            try {
                const { data } = await axios.get("/api/partner/my-active")
                // no ride assigned right now
                // on poll, keep local booking: completed screen needs it
                if(!data){
                    if (first) setBooking(null)
                    // ride vanished mid-way = cancelled by customer, say so
                    else setStatus((prev)=> prev==="completed" ? prev : "cancelled")
                    return
                }
                setBooking(data)
                setStatus(data.bookingStatus)
                const pick = data.pickUpLocation?.coordinates
                const drop = data.dropLocation?.coordinates
                if (pick?.length >= 2) setPickUpPos([pick[1], pick[0]])
                if (drop?.length >= 2) setDropPos([drop[1], drop[0]])
            } catch (error: any) {
            } finally {
                if (first) setLoading(false)
            }
        }
        fetch(true)
        timer = setInterval(() => fetch(), 5000)
        // stop polling when page closes
        return () => { if (timer) clearInterval(timer) }
    }, [])

    // open / close chat with customer
    const onChatToggle = () => {
        setChatOpen(prev => !prev)
    }

    // watch driver location, keep sending it on socket
    useEffect(() => {
        if (!navigator.geolocation || !booking?._id) return;

        const socket = getSocket()
        const watchId = navigator.geolocation.watchPosition((pos) => {
            const lat = pos.coords.latitude
            const lon = pos.coords.longitude
            setDriverPos([lat, lon])
            // customer sees driver moving live from this
            socket.emit("driver-location-update", {
                bookingId: booking?._id, latitude: lat, longitude: lon, status: status
            })

        }
            ,
            (error) => { setOtpError("Location is off - customer cannot see you moving") }
            ,
            { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }

        )

        // stop gps watch when leaving page
        return () => { navigator.geolocation.clearWatch(watchId) }
    }, [booking?._id, status])

    // join this ride's socket room for location updates
    useEffect(() => {

        if (!booking?._id) return;
        const socket = getSocket()
        // join now and re-join after every reconnect, rooms die on disconnect
        const join = () => socket.emit("join-ride", booking?._id)
        join()
        socket.on("connect", join)
        // location coming back on socket, move driver pin
        // named handler, cleanup removes only this listener
        const onDriverLocation = ({ latitude, longitude }: any) => {
            if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
                setDriverPos([latitude, longitude])
            }
        }
        socket.on("driver-location", onDriverLocation)
        return () => {
            socket.off("driver-location", onDriverLocation)
            socket.off("connect", join)
            socket.emit("leave-ride", booking?._id)
        }
    }, [booking?._id])
    // still fetching ride, show spinner only
    if (loading) {
        return (
            <div className='h-screen w-full bg-zinc-950 flex items-center justify-center'>
                <div className='flex flex-col items-center gap-4'>
                    <div className='w-12 h-12 rounded-full border-2 border-white/20 border-t-white animate-spin' />
                    <p className='text-white/40 text-sm tracking-widest uppercase font-medium'>Loading Ride...</p>
                </div>
            </div>)
    }

    // nothing assigned, plain message screen
    if(booking==null ){
      
        return (<div className='bg-black w-full h-screen flex justify-center items-center text-[20px] text-white'>
         No Active Ride found !
        </div>)
    }

    // ride done - swap whole page for completed screen
    if(status==="completed" && booking){
        return (
            <CompletedScreen booking={booking} role='driver'/>
        )
    }

    // pick label/dot for current status, confirmed as fallback
    const cfg = STATUS_LABEL[booking?.bookingStatus as BookingStatus] ?? STATUS_LABEL.confirmed
    const isActive = ["confirmed", "started"].includes(status)
    // chat only before ride starts
    const canChat = booking?.bookingStatus === "confirmed" || booking?.bookingStatus === "started"
    // confirmed = time to pickup, started = time to drop
    const displayEta = status === "confirmed" ? etaToPickUp : etaToDrop
    const displayDistance = status === "confirmed" ? distanceToPickUp : distanceToDrop
    const paymentStatus = PAYMENT_BADGE[booking?.paymentStatus as PaymentStatus] ?? PAYMENT_BADGE.pending
    // same panel data used on desktop and mobile
    const panelProps = { isActive, displayDistance, displayEta, cfg, status, booking, paymentStatus, canChat, chatOpen, onChatToggle, currentRole: "driver" }
    return (
        <div className='h-screen w-full bg-zinc-100 flex flex-col lg:flex-row overflow-hidden'>
            <div className='relative flex-1 h-full z-0'>
                {/* live map, full screen behind panel */}
                <LiveRideMap
                    driverLocation={driverPos}
                    pickUpLocation={pickUpPos}
                    dropLocation={dropPos}
                    mapStatus={MAP_STATUS[booking?.bookingStatus as BookingStatus] ?? "arriving"}
                    // map sends distance/eta back up here
                    onStats={({ distanceToPickUp, etaToPickUp, distanceToDrop, etaToDrop }) => {
                        setDistanceToPickUp(distanceToPickUp)
                        setEtaToPickUp(etaToPickUp)
                        setDistanceToDrop(distanceToDrop)
                        setEtaToDrop(etaToDrop)
                    }}
                />

                <motion.div
                    initial={{ opacity: 0, y: -16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3, duration: 0.5 }}
                    className="absolute top-4 left-1/2 -translate-x-1/2 z-[500] pointer-events-none"
                >
                    {/* status pill floating on map */}
                    <div className='flex items-center gap-2 bg-white/95 backdrop-blur-sm px-4 py-2 rounded-full shadow-lg border border-zinc-100'>
                        <span className={`w-2 h-2 rounded-full ${cfg.dot} animate-pulse`} />
                        <span className='text-xs font-semibold tracking-wide text-zinc-900'>{cfg.label}</span>
                    </div>
                </motion.div>



            </div>

            {/* desktop */}

            <motion.div
                initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="hidden lg:flex w-[420px] xl:w-[460px] bg-white border-l border-zinc-100 flex-col overflow-hidden"
            >
                {/* desktop side panel header + eta */}
                <div className='bg-zinc-950 px-6 py-5 flex-shrink-0'>
                    <p className='text-zinc-500 text-[10px] tracking-[0.2em] uppercase font-semibold mb-1'>Driver Panel</p>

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
                <div className='flex-1 flex flex-col overflow-hidden'>
                    <div className='flex-1 overflow-y-auto scrollbar-hide'>
                        {/* customer, addresses, fare, chat */}
                        <PanelContent {...panelProps} />
                    </div>

  {/* bottom button swaps: arrived -> pickup otp -> dropped -> drop otp */}
  <div className='flex-shrink-0 border-t border-zinc-100 bg-white px-5 py-4'>
                        <AnimatePresence mode='wait'>
                            {status === "confirmed" && !otpMode && !otpVerified  && (
                                <motion.button
                                    key="arrived"
                                    onClick={() => {
                                        handleSendPickUpOtp()
                                    }}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -6 }}
                                    className="w-full bg-zinc-900 hover:bg-zinc-800 active:scale-[0.97] text-white py-4 rounded-2xl font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2"
                                >
                                    <MapPin size={15} /> I've Arrived at Pickup <ArrowRight size={15} className="ml-1" />

                                </motion.button>
                            )}

                            {status === "confirmed" && otpMode && !otpVerified && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.3 }}
                                    className="bg-zinc-50 border border-zinc-200 rounded-2xl overflow-hidden"
                                >
                                    <div className='bg-zinc-950 px-4 py-3 flex items-center gap-2'>
                                        <KeyRound size={14} className="text-amber-400" />
                                        <p className='text-white text-xs font-bold tracking-wide uppercase'>Enter Customer OTP</p>
                                    </div>
                                    <div className='p-4 space-y-3'>
                                        <p className='text-xs text-zinc-500'>Ask the customer for their 4-digit OTP to start the ride.</p>
                                        <div className='flex justify-center'>
                                            <input
                                                type="text"
                                                value={otp}
                                                maxLength={4}
                                                inputMode="numeric"
                                                onChange={e => { setOtp(e.target.value.replace(/\D/g, "").slice(0, 4)); setOtpError(""); }}
                                                placeholder="· · · ·"
                                                className="w-48 border-2 border-zinc-200 focus:border-zinc-900 rounded-xl px-4 py-3 text-center text-2xl tracking-[0.5em] font-black outline-none transition-colors"
                                            />
                                        </div>
                                        {otpError && (
                                            <motion.p
                                                initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-500 text-xs text-center font-medium"
                                            >
                                                {otpError}
                                            </motion.p>

                                        )}

                                        <div className='flex gap-2'>
                                            <button
                                                onClick={() => { setOtpMode(false); setOtp(""); setOtpError(""); }}
                                                className="flex-1 border border-zinc-200 bg-white text-zinc-700 py-2.5 rounded-xl text-sm font-semibold active:scale-[0.97] transition-all"
                                            >Cancel</button>

                                            <button
                                                onClick={handleVerifyPickUpOtp} disabled={loadingOtp || otp.length < 4}
                                                className="flex-1 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white py-2.5 rounded-xl text-sm font-bold active:scale-[0.97] transition-all"
                                            >
                                                {loadingOtp ? <span className='flex items-center justify-center gap-2'>Verifying...</span> : <span >Verify OTP</span>}
                                            </button>
                                        </div>


                                    </div>
                                </motion.div>
                            )}

                              {status === "started" && !dropOtpMode  && (
                                <motion.button
                                    key="drop"
                                    onClick={() => {
                                        handleSendDropOtp()
                                    }}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -6 }}
                                    className="w-full bg-zinc-900 hover:bg-zinc-800 active:scale-[0.97] text-white py-4 rounded-2xl font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2"
                                >
                                    <Navigation size={15} /> Mark As Dropped <ArrowRight size={15} className="ml-1" />

                                </motion.button>
                            )}

                            {status === "started" && dropOtpMode  && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.3 }}
                                    className="bg-zinc-50 border border-zinc-200 rounded-2xl overflow-hidden"
                                >
                                    <div className='bg-zinc-950 px-4 py-3 flex items-center gap-2'>
                                        <KeyRound size={14} className="text-amber-400" />
                                        <p className='text-white text-xs font-bold tracking-wide uppercase'>Enter Customer OTP</p>
                                    </div>
                                    <div className='p-4 space-y-3'>
                                        <p className='text-xs text-zinc-500'>Ask the customer for their 4-digit OTP to complete the ride.</p>
                                        <div className='flex justify-center'>
                                            <input
                                                type="text"
                                                value={dropOtp}
                                                maxLength={4}
                                                inputMode="numeric"
                                                onChange={e => { setDropOtp(e.target.value.replace(/\D/g, "").slice(0, 4)); setDropOtpError(""); }}
                                                placeholder="· · · ·"
                                                className="w-48 border-2 border-zinc-200 focus:border-zinc-900 rounded-xl px-4 py-3 text-center text-2xl tracking-[0.5em] font-black outline-none transition-colors"
                                            />
                                        </div>
                                        {dropOtpError && (
                                            <motion.p
                                                initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-500 text-xs text-center font-medium"
                                            >
                                                {dropOtpError}
                                            </motion.p>

                                        )}

                                        <div className='flex gap-2'>
                                            <button
                                                onClick={() => { setDropOtpMode(false); setDropOtp(""); setDropOtpError(""); }}
                                                className="flex-1 border border-zinc-200 bg-white text-zinc-700 py-2.5 rounded-xl text-sm font-semibold active:scale-[0.97] transition-all"
                                            >Cancel</button>

                                            <button
                                                onClick={handleVerifyDropOtp} disabled={loadingDropOtp || dropOtp.length < 4}
                                                className="flex-1 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white py-2.5 rounded-xl text-sm font-bold active:scale-[0.97] transition-all"
                                            >
                                                {loadingDropOtp ? <span className='flex items-center justify-center gap-2'>Verifying...</span> : <span >Verify OTP</span>}
                                            </button>
                                        </div>


                                    </div>
                                </motion.div>
                            )}

                        </AnimatePresence>
                    </div>

                </div>
            </motion.div>

            {/* mobile view */}

            <div className='lg:hidden fixed bottom-0 left-0 right-0 z-20 pointer-events-none'>
                <motion.div
                    className="bg-white rounded-t-3xl shadow-2xl pointer-events-auto overflow-hidden flex flex-col"
                    // tap header to expand sheet, else small strip
                    animate={{ height: expanded ? "82vh" : 142 }}
                    transition={{ type: "spring", stiffness: 320, damping: 38 }}
                >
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
                                    <ChevronUp size={16} className="text-zinc-600" />

                                </motion.div>
                            </div>
                        </div>
                        <div className='h-px bg-zinc-100 mx-5' />

                    </div>

                    <div className='flex-1 overflow-y-auto min-h-0'>
                        {/* same panel, inside mobile sheet */}
                        <PanelContent {...panelProps} />
                    </div>


                    {/* same arrived / otp / dropped buttons on mobile */}
                    <div className='flex-shrink-0 border-t border-zinc-100 bg-white px-5 py-4'>
                        <AnimatePresence mode='wait'>
                            {status === "confirmed" && !otpMode && !otpVerified  && (
                                <motion.button
                                    key="arrived"
                                    onClick={() => {
                                        handleSendPickUpOtp()
                                    }}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -6 }}
                                    className="w-full bg-zinc-900 hover:bg-zinc-800 active:scale-[0.97] text-white py-4 rounded-2xl font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2"
                                >
                                    <MapPin size={15} /> I've Arrived at Pickup <ArrowRight size={15} className="ml-1" />

                                </motion.button>
                            )}

                            {status === "confirmed" && otpMode && !otpVerified && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.3 }}
                                    className="bg-zinc-50 border border-zinc-200 rounded-2xl overflow-hidden"
                                >
                                    <div className='bg-zinc-950 px-4 py-3 flex items-center gap-2'>
                                        <KeyRound size={14} className="text-amber-400" />
                                        <p className='text-white text-xs font-bold tracking-wide uppercase'>Enter Customer OTP</p>
                                    </div>
                                    <div className='p-4 space-y-3'>
                                        <p className='text-xs text-zinc-500'>Ask the customer for their 4-digit OTP to start the ride.</p>
                                        <div className='flex justify-center'>
                                            <input
                                                type="text"
                                                value={otp}
                                                maxLength={4}
                                                inputMode="numeric"
                                                onChange={e => { setOtp(e.target.value.replace(/\D/g, "").slice(0, 4)); setOtpError(""); }}
                                                placeholder="· · · ·"
                                                className="w-48 border-2 border-zinc-200 focus:border-zinc-900 rounded-xl px-4 py-3 text-center text-2xl tracking-[0.5em] font-black outline-none transition-colors"
                                            />
                                        </div>
                                        {otpError && (
                                            <motion.p
                                                initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-500 text-xs text-center font-medium"
                                            >
                                                {otpError}
                                            </motion.p>

                                        )}

                                        <div className='flex gap-2'>
                                            <button
                                                onClick={() => { setOtpMode(false); setOtp(""); setOtpError(""); }}
                                                className="flex-1 border border-zinc-200 bg-white text-zinc-700 py-2.5 rounded-xl text-sm font-semibold active:scale-[0.97] transition-all"
                                            >Cancel</button>

                                            <button
                                                onClick={handleVerifyPickUpOtp} disabled={loadingOtp || otp.length < 4}
                                                className="flex-1 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white py-2.5 rounded-xl text-sm font-bold active:scale-[0.97] transition-all"
                                            >
                                                {loadingOtp ? <span className='flex items-center justify-center gap-2'>Verifying...</span> : <span >Verify OTP</span>}
                                            </button>
                                        </div>


                                    </div>
                                </motion.div>
                            )}

                              {status === "started" && !dropOtpMode  && (
                                <motion.button
                                    key="drop"
                                    onClick={() => {
                                        handleSendDropOtp()
                                    }}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -6 }}
                                    className="w-full bg-zinc-900 hover:bg-zinc-800 active:scale-[0.97] text-white py-4 rounded-2xl font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2"
                                >
                                    <Navigation size={15} /> Mark As Dropped <ArrowRight size={15} className="ml-1" />

                                </motion.button>
                            )}

                            {status === "started" && dropOtpMode  && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.3 }}
                                    className="bg-zinc-50 border border-zinc-200 rounded-2xl overflow-hidden"
                                >
                                    <div className='bg-zinc-950 px-4 py-3 flex items-center gap-2'>
                                        <KeyRound size={14} className="text-amber-400" />
                                        <p className='text-white text-xs font-bold tracking-wide uppercase'>Enter Customer OTP</p>
                                    </div>
                                    <div className='p-4 space-y-3'>
                                        <p className='text-xs text-zinc-500'>Ask the customer for their 4-digit OTP to complete the ride.</p>
                                        <div className='flex justify-center'>
                                            <input
                                                type="text"
                                                value={dropOtp}
                                                maxLength={4}
                                                inputMode="numeric"
                                                onChange={e => { setDropOtp(e.target.value.replace(/\D/g, "").slice(0, 4)); setDropOtpError(""); }}
                                                placeholder="· · · ·"
                                                className="w-48 border-2 border-zinc-200 focus:border-zinc-900 rounded-xl px-4 py-3 text-center text-2xl tracking-[0.5em] font-black outline-none transition-colors"
                                            />
                                        </div>
                                        {dropOtpError && (
                                            <motion.p
                                                initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-500 text-xs text-center font-medium"
                                            >
                                                {dropOtpError}
                                            </motion.p>

                                        )}

                                        <div className='flex gap-2'>
                                            <button
                                                onClick={() => { setDropOtpMode(false); setDropOtp(""); setDropOtpError(""); }}
                                                className="flex-1 border border-zinc-200 bg-white text-zinc-700 py-2.5 rounded-xl text-sm font-semibold active:scale-[0.97] transition-all"
                                            >Cancel</button>

                                            <button
                                                onClick={handleVerifyDropOtp} disabled={loadingDropOtp || dropOtp.length < 4}
                                                className="flex-1 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white py-2.5 rounded-xl text-sm font-bold active:scale-[0.97] transition-all"
                                            >
                                                {loadingDropOtp ? <span className='flex items-center justify-center gap-2'>Verifying...</span> : <span >Verify OTP</span>}
                                            </button>
                                        </div>


                                    </div>
                                </motion.div>
                            )}

                        </AnimatePresence>
                    </div>









                </motion.div>
            </div>
        </div>
    )
}

export default page
