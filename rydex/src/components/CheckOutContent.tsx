'use client'
// full checkout flow, request, accept, then pay
import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from "motion/react"
import { ArrowRight, Banknote, Bike, Car, CheckCircle, Clock, CreditCard, IndianRupee, Loader2, MapPin, Navigation, Shield, Truck, Wallet, XCircle } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { div } from 'motion/react-client';
import axios from 'axios';
// Razorpay checkout comes from script tag below, not the server package
import { getSocket } from '@/lib/socket';
import { useAutoRefresh } from '@/hooks/useAutoRefresh';
// icon and name for each vehicle type
const VEHICLE_META: any = {
  bike: { label: "Bike", Icon: Bike },
  auto: { label: "Auto", Icon: Car },
  car: { label: "Car", Icon: Car },
  loading: { label: "Loading", Icon: Truck },
  truck: { label: "Truck", Icon: Truck },
};
// every screen this checkout can show
type Status = "idle" | "requested" | "awaiting_payment"
  | "rejected" | "expired"
  | "payment" | "confirmed" | "started" | "completed" | "cancelled";
function CheckOutContent() {
  const router = useRouter()
  // pickup, drop, fare come in the URL
  const params = useSearchParams()
  const [pickUp, setPickUp] = useState(params.get("pickUp") || "")
  const [drop, setDrop] = useState(params.get("drop") || "")
  const mobile = params.get("mobile")
  // map points for pickup and drop
  const pickUpLat = Number(params.get("pickUpLat"))
  const pickUpLon = Number(params.get("pickUpLon"))
  const dropLat = Number(params.get("dropLat"))
  const dropLon = Number(params.get("dropLon"))
  // vehicle, driver and fare picked earlier
  const vehicle = params.get("vehicle") || ""
  const driverId = params.get("driverId") || ""
  const vehicleId = params.get("vehicleId") || ""
  // fare from url, or from restored booking after refresh
  const [fare, setFare] = useState(params.get("fare") || "")
  const [error, setError] = useState("")
  // bad vehicle in url should not crash the page
  const { Icon, label } = VEHICLE_META[vehicle] ?? { label: "Vehicle", Icon: Car }
  // loading spinner, status picks the screen, booking is saved here
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState<Status>("idle")
  const [booking, setBooking] = useState<any>()
  // cash is picked by default
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "online">("cash")

  // tap request and the booking is created
  const handleRequestBooking = async () => {
    // already sending, ignore extra taps
    if (loading) return
    // basic checks before sending, no booking with missing pieces
    const coordsOk = [pickUpLat, pickUpLon, dropLat, dropLon].every(
      (n) => Number.isFinite(n) && n !== 0
    )
    if (!pickUp.trim() || !drop.trim() || !driverId || !vehicleId || !coordsOk || !(Number(fare) > 0)) {
      setError("Ride details are incomplete. Please search and pick a vehicle again.")
      return
    }
    setError("")
    setLoading(true)
    try {
      // send the ride request to backend
      const { data } = await axios.post("/api/booking/create", {

        driverId,
        vehicleId,
        pickUpAddress: pickUp,
        dropAddress: drop,
        // geo point order is lon, lat, not lat, lon
        pickUpLocation: {
          type: "Point",
          coordinates: [pickUpLon, pickUpLat]
        },
        dropLocation: {
          type: "Point",
          coordinates: [dropLon, dropLat]
        },
        fare,
        mobileNumber: mobile,
      })
      // booking saved, show its real status, not always requested
      setBooking(data)
      setLoading(false)
      if (data.bookingStatus === "confirmed" || data.bookingStatus === "started") {
        window.location.href = `/user/ride/${data._id}`
        return
      }
      setStatus(data.bookingStatus || "requested")
      // request failed, stop the spinner and say why
    } catch (error: any) {
      setLoading(false)
      setError(error?.response?.data?.message || "Could not send ride request. Please try again.")
    }
  }

    // driver accept or reject comes over socket
    useEffect(()=>{
       // live connection for driver reply
       const socket=getSocket()
       // driver said yes, move towards payment
       // named handlers, cleanup removes only these listeners
       const onAccept = (data:any)=>{
        // payload is {bookingId,status} now, plain string is old shape
        const st = typeof data === "string" ? data : data?.status
        if (st === "awaiting_payment") setStatus(st)
       }
       const onReject = (data:any)=>{
        const st = typeof data === "string" ? data : data?.status
        if (st === "rejected") setStatus(st)
       }
       socket.on("accept-booking",onAccept)
       // driver said no, back to start
       socket.on("reject-booking",onReject)
       // stop listening when page closes
       return ()=>{
          socket.off("accept-booking",onAccept)
          socket.off("reject-booking",onReject)
       }
      },[])

  // razorpay script loads only at payment time
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {

      // no browser on server, cannot load script
      if (typeof window === "undefined") {
        resolve(false)
        return;
      }

      // already loaded once, reuse it
      if ((window as any).Razorpay) {
        resolve(true)
        return;
      }

      // add razorpay script to the page
      const script = document.createElement("script")
      script.src = "https://checkout.razorpay.com/v1/checkout.js"
      script.onload = () => resolve(true)
      script.onerror = () => resolve(false)
      document.body.appendChild(script)
    })
  }

  // cash or online, both confirm from here
  const handleConfirmPayment = async () => {
    // no booking yet, nothing to pay; ignore extra taps while paying
    if (!booking || !paymentMethod || loading) return;
    // clear old error, fresh try starts clean
    setError("")
    setLoading(true)
    try {

      // online path, razorpay popup will open
      if (paymentMethod == "online") {
        const razorpayLoaded = await loadRazorpayScript()
        if (!razorpayLoaded) {
          setError("Payment page could not load. Check internet and try again.")
          setLoading(false)
          return
        }

        // backend makes the payment order first
        const { data } = await axios.post("/api/payment/create", {
          bookingId: booking._id
        })

        // money already taken earlier, verify was lost, go to ride
        if (data.alreadyPaid) {
          setLoading(false)
          setStatus("confirmed")
          window.location.href = `/user/ride/${booking._id}`
          return
        }
        // key from backend, same key that made the order
        const razorpayKey = data.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
        if (!razorpayKey || !data.orderId) {
          setError("Payment is not configured. Please try cash or contact support.")
          setLoading(false)
          return
        }

        // razorpay popup settings, amount from backend
        const paymentObject = new (window as any).Razorpay({
          key: razorpayKey,
          amount: data.amount,
          currency: "INR",
          name: "RideX",
          description: "Ride Payment",
          order_id: data.orderId,
          // verify with backend after payment
          handler: async function (response: any) {
            try {
              const { data } = await axios.post("/api/payment/verify", {
                bookingId: booking._id,
                ...response
              })
              setLoading(false)

              // payment verified, go to live ride
              if (data.success) {
                setError("")
                setStatus("confirmed")
                window.location.href = `/user/ride/${booking._id}`
              } else {
                setError("Payment could not be verified. If money was deducted, do not pay again - contact support.")
              }
            } catch (error:any) {
              // verify failed, unlock the pay button and say why
              setLoading(false)
              setError(error?.response?.data?.message || "Payment could not be verified. If money was deducted, do not pay again.")
            }
          },
          modal: {
            // user closed razorpay popup, stop the spinner
            ondismiss: function () {
              setLoading(false)
            }
          }

        })

        // payment failed inside popup, show reason
        // popup stays open for retry, ondismiss unlocks the button
        paymentObject.on("payment.failed", function (response: any) {
          setError(response?.error?.description || "Payment failed. Please try again.")
        })

        // open the razorpay popup now
        paymentObject.open()

        // cash means no online payment
      } else {
        // tell backend this cash ride is confirmed
        const { data } = await axios.post(`/api/booking/${booking._id}/confirm`)
        setLoading(false)
        if (data.success) {
          setStatus("confirmed")
          window.location.href = `/user/ride/${booking._id}`
        } else {
          setError("Could not confirm. Please try again.")
        }
      }
      // something failed, unlock the button and show the reason
    } catch (error:any) {
      setLoading(false)
      const msg = error?.response?.data?.message || "Payment failed. Please try again."
      setError(msg)
      if (/expired/i.test(msg)) setStatus("expired")
    }

  }


  // bring back the running booking on refresh
  const fetchActiveBooking = async () => {
    try {
      // ask backend for any running booking
      const { data } = await axios.get("/api/booking/active")
      const active = data?.booking
      // "idle" text or null means no running booking
      if (!active || typeof active !== "object") return
      setBooking(active)
      // refresh lost url details, fill summary from booking
      setPickUp((prev) => prev || active.pickUpAddress || "")
      setDrop((prev) => prev || active.dropAddress || "")
      setFare((prev) => prev || String(active.fare ?? ""))
      // restore that booking status on screen
      // started / confirmed get a status card below, never a blank card
      if (active.bookingStatus) setStatus(active.bookingStatus)
    } catch (error) {
    }
  }

  // user cancels while waiting for driver
  const handleCancel = async () => {
    if (!booking?._id) { setStatus("idle"); return }
    try {
      const { data } = await axios.post(`/api/booking/${booking._id}/cancel`)
      setBooking(undefined)
      setStatus("idle")
    } catch (error:any) {
      setError(error?.response?.data?.message || "Could not cancel. Please try again.")
    }
  }

  // check for running booking on first load
  useEffect(() => {
    fetchActiveBooking()
  }, [])
  // waiting for driver / payment: poll too, socket event can be missed
  // this is what removes the manual-refresh problem on checkout
  useAutoRefresh(()=>{
    if (status==="requested" || status==="awaiting_payment") fetchActiveBooking()
  },5000)

  // show payment options 2 seconds after accept
  useEffect(() => {
    // only after driver accepts
    if (status !== "awaiting_payment") return;
    const t = setTimeout(() => {
      setStatus("payment")
    }, 2000)
    // clear timer if user leaves early
    return () => { clearTimeout(t) }
  }, [status])
  // no valid vehicle picked and no running ride, ask user to book again
  // a started / confirmed ride must still show its status card
  const hasRunningRide = !!booking?._id && ["started", "confirmed", "completed"].includes(status)
  if (!VEHICLE_META[vehicle] && !hasRunningRide) {
    return (
      <div className='min-h-screen bg-zinc-100 px-4 py-12 flex items-center justify-center'>
        <div className='bg-white rounded-3xl border border-zinc-200 p-8 text-center max-w-md'>
          <h1 className='text-2xl font-black text-zinc-900 mb-2'>No vehicle selected</h1>
          <p className='text-zinc-500 text-sm mb-6'>Please pick a vehicle first, then come back to checkout.</p>
          <button
            onClick={() => router.push("/user/book")}
            className="bg-zinc-900 hover:bg-black text-white font-black text-sm px-6 py-3 rounded-2xl"
          >
            Search Vehicles
          </button>
        </div>
      </div>
    )
  }
  // left card is ride summary, right card changes with status
  return (
    <div className='min-h-screen bg-zinc-100 px-4 py-12'>
      <div className='relative max-w-6xl mx-auto z-10'>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mb-10"
        >
          <div className='flex items-center gap-2 mb-2'>
            <div className='h-px w-8 bg-zinc-900' />
            <span className='text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400'>Booking</span>
          </div>
          <h1 className='text-4xl font-black tracking-tight text-zinc-900'>Checkout</h1>
          <p className='text-zinc-400 text-sm mt-1.5 font-medium'>Review your ride and confirm</p>
        </motion.div>
        {/* ride summary and action card */}
        <div className='grid lg:grid-cols-2 gap-6'>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white rounded-3xl border border-zinc-200 overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.07)]"
          >
            <div className='h-1 bg-zinc-900' />
            <div className='p-8 sm:p-10'>

              <div className='flex items-center justify-between mb-8"'>
                <div>
                  <div className='text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400 mb-1'>Selected Vehicle</div>
                  <div className='text-3xl font-black tracking-tight text-zinc-900'>{vehicle || label}</div>
                </div>
                <div className='w-16 h-16 bg-zinc-900 rounded-2xl flex items-center justify-center shadow-lg'>
                  <Icon size={28} className={"text-white"} />
                </div>
              </div>

              {/* pickup and drop */}
              <div className='bg-zinc-50 border border-zinc-100 rounded-2xl overflow-hidden mb-8'>
                <div className='flex gap-4 px-5 py-4 border-b border-zinc-100'>
                  <div className='flex flex-col items-center flex-shrink-0 pt-0.5'>
                    <div className='w-3 h-3 rounded-full bg-zinc-900 border-2 border-white ring-1 ring-zinc-300' />
                    <div className="w-px flex-1 bg-zinc-300 my-1" style={{ minHeight: 12 }} />
                  </div>
                  <div className='flex-1 min-w-0'>
                    <div className='text-[9px] font-black uppercase tracking-[0.18em] text-zinc-400 mb-0.5'>Pickup</div>
                    <div className='text-sm font-semibold text-zinc-900 leading-snug truncate'>{pickUp}</div>
                  </div>
                  <MapPin size={14} className="text-zinc-400 flex-shrink-0 mt-1" />
                </div>


                <div className='flex gap-4 px-5 py-4 border-b border-zinc-100'>
                  <div className='flex flex-col items-center flex-shrink-0 pt-0.5'>
                    <div className='w-3 h-3 rounded-full bg-zinc-900 border-2 border-white ring-1 ring-zinc-300' />

                  </div>
                  <div className='flex-1 min-w-0'>
                    <div className='text-[9px] font-black uppercase tracking-[0.18em] text-zinc-400 mb-0.5'>Drop</div>
                    <div className='text-sm font-semibold text-zinc-900 leading-snug truncate'>{drop}</div>
                  </div>
                  <Navigation size={14} className="text-zinc-400 flex-shrink-0 mt-1" />
                </div>
              </div>

              {/* total fare */}
              <div className='flex items-end justify-between pt-6 border-t border-zinc-100'>
                <div >
                  <p className='text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400 mb-1'>Total Fare</p>
                  <p className='text-zinc-400 text-xs font-medium'>Includes base + distance charges</p>
                </div>

                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.3, type: "spring", stiffness: 200 }}
                  className="flex items-baseline gap-1"
                >
                  <span className='text-zinc-400 text-lg font-black'><IndianRupee /></span>
                  <span className='text-zinc-900 text-5xl font-black tracking-tight leading-none'>{fare || booking?.fare || "-"}</span>
                </motion.div>
              </div>


            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white rounded-3xl border border-zinc-200 overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.07)] flex flex-col"
          >
            <div className='h-1 bg-zinc-900' />
            <div className='flex-1 p-8 sm:p-10 flex flex-col'>
              {/* one screen at a time, based on status */}
              <AnimatePresence mode="wait">

                {/* idle or rejected, request button */}
                {(status == "idle" || status == "rejected") && (
                  <motion.div
                    key="idle"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.3 }}
                    className="flex flex-col flex-1 justify-between"
                  >
                    <div>
                      <p className='text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400 mb-1'>Ready to go?</p>
                      <h3 className='text-2xl font-black text-zinc-900 mb-6'>Confirm Your Ride</h3>
                      <div className='bg-zinc-50 border border-zinc-100 rounded-2xl p-5 space-y-3'>
                        {
                          [
                            { icon: <Clock size={14} />, text: "Driver will respond within 2 minutes" },
                            { icon: <Shield size={14} />, text: "Verified & insured drivers only" },
                            { icon: <CreditCard size={14} />, text: "Pay after driver accepts" },
                          ].map((item, i) => (
                            <div key={i} className="flex items-center gap-3">
                              <div className='w-7 h-7 rounded-xl bg-zinc-200 flex items-center justify-center text-zinc-600 flex-shrink-0'>{item.icon}</div>
                              <p className='text-zinc-500 text-xs font-medium'>{item.text}</p>
                            </div>
                          ))
                        }
                      </div>
                    </div>
                    {error && <p className='text-red-500 text-sm font-medium mt-4'>{error}</p>}
                    {/* request ride button */}
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      whileHover={{ scale: 1.02 }}
                      onClick={handleRequestBooking}
                      disabled={loading}
                      className="w-full h-14 mt-8 bg-zinc-900 hover:bg-black disabled:opacity-40 text-white font-black text-sm rounded-2xl flex items-center justify-center gap-2.5 transition-colors shadow-md"
                    >
                      {loading
                        ? <Loader2 size={17} className="animate-spin" />
                        : <><span >Request Ride </span><ArrowRight size={15} /></>}
                    </motion.button>

                  </motion.div>
                )}

                {/* waiting for driver to accept */}
                {status == "requested" && (
                  <motion.div
                    key="requested"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35 }}
                    className="flex flex-col flex-1 items-center justify-center gap-6 text-center"
                  >
                    <div className='relative'>
                      <motion.div
                        animate={{ scale: [1, 1.5, 1], opacity: [0.3, 0, 0.3] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="absolute inset-0 rounded-full bg-zinc-900"
                      />

                      <div className='relative w-20 h-20 rounded-full bg-zinc-100 border-2 border-zinc-200 flex items-center justify-center'>
                        <Loader2 size={28} className='text-zinc-900 animate-spin' />
                      </div>

                    </div>
                    <div>
                      <h3 className='text-xl font-black text-zinc-900 mb-1'>Finding Your Driver</h3>
                      <p className='text-zinc-400 text-sm font-medium'>Waiting for driver to accept…</p>
                      {error && <p className='text-red-500 text-sm font-medium mt-3'>{error}</p>}
                    </div>

                    {/* cancel while waiting */}
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      onClick={handleCancel}
                      className="flex items-center gap-2 text-xs font-bold text-zinc-400 hover:text-zinc-900 transition-colors border border-zinc-200 hover:border-zinc-400 px-4 py-2.5 rounded-xl"
                    >
                      <XCircle size={13} /> Cancel Request
                    </motion.button>

                  </motion.div>
                )}

                {/* driver accepted, short pause before payment */}
                {status == "awaiting_payment" && (
                  <motion.div
                    key="awaiting_payment"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35 }}
                    className="flex flex-col flex-1 items-center justify-center gap-5 text-center"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 260, damping: 16 }}
                      className="w-20 h-20 rounded-full bg-zinc-100 border-2 border-zinc-200 flex items-center justify-center"
                    >
                      <CheckCircle size={36} className='text-zinc-900' />
                    </motion.div>

                    <div>
                      <h3 className='text-xl font-black text-zinc-900 mb-1'>Driver Accepted</h3>
                      <p className='text-zinc-400 text-sm font-medium'>Preparing payment options…</p>
                    </div>
                    <div className='w-48 h-1.5 bg-zinc-100 rounded-full overflow-hidden'>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: "100%" }}
                        transition={{ duration: 2 }}
                        className="h-full bg-zinc-900 rounded-full"
                      />


                    </div>

                  </motion.div>
                )}

                {/* choose cash or online */}
                {status == "payment" && (
                  <motion.div
                    key="payment"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="flex flex-col flex-1 gap-6"
                  >
                    <div>
                      <p className='text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400 mb-1'>Almost There</p>
                      <h3 className='text-2xl font-black text-zinc-900'>Select Payment Method</h3>
                      {error && <p className='text-red-500 text-sm font-medium mt-3'>{error}</p>}
                    </div>

                    {/* two payment options */}
                    <div className='space-y-3'>
                      {[
                        { id: "cash", Icon: Banknote, title: "Cash", sub: "Pay driver after ride" },
                        { id: "online", Icon: Wallet, title: "Online Payment", sub: "UPI · Card · Netbanking" }
                      ].map((p, i) => {
                        // highlight the picked option
                        const active = paymentMethod == p.id
                        return (
                          <motion.div
                            key={p.id}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => setPaymentMethod(p.id as any)}
                            className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all duration-200 ${active ? "bg-zinc-900 border-zinc-900" : "bg-zinc-50 border-zinc-200 hover:border-zinc-400"
                              }`}
                          >
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${active ? "bg-white/10" : "bg-zinc-200"
                              }`}><p.Icon size={18} className={active ? "text-white" : "text-zinc-600"} /></div>
                            <div className='flex-1 min-w-0'>
                              <p className={`text-sm font-bold ${active ? "text-white" : "text-zinc-900"}`}>{p.title}</p>
                              <p className={`text-xs font-medium ${active ? "text-zinc-400" : "text-zinc-400"}`}>{p.sub}</p>
                            </div>

                            <AnimatePresence>
                              {active && (
                                <motion.div
                                  initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
                                >
                                  <CheckCircle size={16} className="text-white flex-shrink-0" />
                                </motion.div>
                              )}
                            </AnimatePresence>



                          </motion.div>
                        )
                      })}
                    </div>
                    {/* confirm cash or pay online */}
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={handleConfirmPayment}
                      whileHover={paymentMethod ? { scale: 1.02 } : {}}
                      disabled={!paymentMethod || loading}
                      className="w-full h-14 bg-zinc-900 hover:bg-black disabled:opacity-30 text-white font-black text-sm rounded-2xl flex items-center justify-center gap-2.5 transition-colors shadow-md mt-auto"
                    >
                      {loading
                        ?
                        <Loader2 size={17} className="animate-spin" />
                        :
                        paymentMethod == "cash"
                          ?
                          <>
                            <Banknote size={16} /><span>Confirm Cash Ride</span></>
                          :
                          <><span>Proceed to Payment</span><ArrowRight size={16} /></>}
                    </motion.button>

                  </motion.div>
                )}

                {/* ride confirmed */}
                {status == "confirmed" && (
                  <motion.div
                    key="confirmed"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4 }}
                    className="flex flex-col flex-1 items-center justify-center gap-6 text-center"
                  >
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 240, damping: 14, delay: 0.1 }}
                      className="relative"
                    >
                      <div className='w-24 h-24 rounded-full bg-zinc-100 border-2 border-zinc-200 flex items-center justify-center'>
                        <CheckCircle size={44} className="text-zinc-900" />
                      </div>
                      {[0, 1].map(i => (

                        <motion.div
                          initial={{ scale: 1, opacity: 0.5 }}
                          animate={{ scale: 2.2 + i * 0.6, opacity: 0 }}
                          transition={{ duration: 0.9, delay: 0.2 + i * 0.15 }}
                          className="absolute inset-0 rounded-full border-2 border-zinc-900"
                        />
                      ))}

                    </motion.div>
                    <div >
                      <motion.h3
initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
                        className="text-2xl font-black text-zinc-900 mb-1"
                      >Ride Confirmed!
                      </motion.h3>
                      <motion.p
                       initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
                        className="text-zinc-400 text-sm font-medium max-w-xs"
                      >
                        Your driver is on the way. Track live from the ride screen.
                      </motion.p>
                    </div>

                    {/* go to live tracking */}
                    <motion.button
                    initial={{ opacity: 0, y: 8 }} 
                    animate={{ opacity: 1, y: 0 }} 
                    transition={{ delay: 0.5 }}
                      whileTap={{ scale: 0.97 }} 
                      whileHover={{ scale: 1.03 }}
                      onClick={() => { if (booking?._id) window.location.href = `/user/ride/${booking._id}`; }}
                      className="flex items-center gap-2.5 bg-zinc-900 hover:bg-black text-white font-black text-sm px-8 py-4 rounded-2xl transition-colors shadow-md"
                    >
                      Track Your Ride <ArrowRight size={16}/>
                    </motion.button>

                  </motion.div>
                )}
                {/* ride already started / finished / dead, e.g. after refresh
                    show a clear status card, never a blank card */}
                {(status == "started" || status == "completed" || status == "cancelled" || status == "expired") && (
                  <motion.div
                    key="ride-status"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35 }}
                    className="flex flex-col flex-1 items-center justify-center gap-6 text-center"
                  >
                    <div className='w-20 h-20 rounded-full bg-zinc-100 border-2 border-zinc-200 flex items-center justify-center'>
                      {status == "started" || status == "completed"
                        ? <CheckCircle size={36} className='text-zinc-900' />
                        : <XCircle size={36} className='text-zinc-900' />}
                    </div>
                    <div>
                      <h3 className='text-xl font-black text-zinc-900 mb-1'>
                        {status == "started" ? "Ride in Progress"
                          : status == "completed" ? "Ride Completed"
                          : status == "cancelled" ? "Ride Cancelled" : "Request Expired"}
                      </h3>
                      <p className='text-zinc-400 text-sm font-medium max-w-xs'>
                        {status == "started" ? "Your ride has started. Track it live from the ride screen."
                          : status == "completed" ? "This ride is finished. See it in your bookings."
                          : "This request is no longer active. You can book a new ride."}
                      </p>
                    </div>
                    {(status == "started" || status == "completed") && booking?._id ? (
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => { window.location.href = `/user/ride/${booking._id}`; }}
                        className="flex items-center gap-2.5 bg-zinc-900 hover:bg-black text-white font-black text-sm px-8 py-4 rounded-2xl transition-colors shadow-md"
                      >
                        {status == "started" ? "Track Your Ride" : "View Ride"} <ArrowRight size={16}/>
                      </motion.button>
                    ) : (
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => router.push("/user/book")}
                        className="flex items-center gap-2.5 bg-zinc-900 hover:bg-black text-white font-black text-sm px-8 py-4 rounded-2xl transition-colors shadow-md"
                      >
                        Book a Ride <ArrowRight size={16}/>
                      </motion.button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>


          </motion.div>

        </div>
      </div>
    </div>
  )
}

export default CheckOutContent
