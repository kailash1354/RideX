'use client'
// partner onboarding, 8 steps then live
import { RootState } from '@/redux/store';
import React, { useEffect, useState } from 'react'
import { useSelector } from 'react-redux';
import { motion } from "motion/react"
import { ArrowRight, Check, Clock, Lock, Video } from 'lucide-react';
import { useRouter } from 'next/navigation';
import RejectionCard from './RejectionCard';
import StatusCard from './StatusCard';
import ActionCard from './ActionCard';
import axios from 'axios';
import PricingModal from './PricingModal';
import { IVehicle } from '@/models/vehicle.model';
import PartnerEarning from './PartnerEarning';
// one onboarding step, route is optional
type Step = {
    id: number,
    title: string,
    route?: string
};

/* ================= STEPS ================= */

// all 8 steps in order
const STEPS: Step[] = [
    { id: 1, title: "Vehicle", route: "/partner/onboarding/vehicle" },
    { id: 2, title: "Documents", route: "/partner/onboarding/documents" },
    { id: 3, title: "Bank", route: "/partner/onboarding/bank" },
    { id: 4, title: "Review" },
    { id: 5, title: "Video KYC" },
    { id: 6, title: "Pricing" },
    { id: 7, title: "Final Review" },
    { id: 8, title: "Live" },
];

const TOTAL_STEPS = STEPS.length;

function PartnerDashboard() {
    // current step partner is on
    const [activeStep, setActiveStep] = useState(0)
    const { userData } = useSelector((state: RootState) => state.user)
    const router = useRouter()
    // KYC request spinner, pricing modal, vehicle data
    const [requestLoading,setRequestLoading]=useState(false)
    const [showPricing,setShowPricing]=useState(false)
    const [vehicleData,setVehicleData]=useState<IVehicle | null>(null)
    // next step after the ones already done
    useEffect(() => {
        if (userData) {
            setActiveStep((userData.partnerOnBoardingSteps ?? 0) + 1)
        }
    }, [userData])

    // saved pricing, passed to the modal
    const handleGetPricing=async ()=>{
        try {
            // get saved pricing from backend
            const {data}=await axios.get("/api/partner/onboarding/pricing")
            setVehicleData(data)
        } catch (error) {
        }
    }
    // load pricing once on open
    useEffect(()=>{
      handleGetPricing()
    },[])

    // pricing opens a modal, not a page
    const goToStep = (step: Step) => {

        // pricing step opens modal, only if approved
        if(step.id==6 && userData?.partnerStatus==="approved" && userData.videoKycStatus==="approved"){
            setShowPricing(true)
            return;
        }
        // locked steps do not open on click
        if (step.route && step.id <= activeStep) {
            router.push(step.route)
        }
    }

    // fully live, last step also counts as done
    const isLive = activeStep == 8 && vehicleData?.status == "approved"
    // how full the progress line looks
    const progressPercentage = isLive ? 100 : Math.min(100, Math.max(0, ((activeStep - 1) / (TOTAL_STEPS - 1)) * 100))
    return (
        <div className='min-h-screen bg-linear-to-br from-gray-100 to-gray-200 px-4 pt-28 pb-20'>
            <div className='max-w-7xl mx-auto space-y-16'>
                {/* page heading */}
                <div>
                    <h1 className='text-4xl font-bold'>Partner Onboarding</h1>
                    <p className='text-gray-600 mt-3'>Complete all steps to activate your account</p>
                </div>

                {/* progress line with step circles */}
                <div className='bg-white rounded-3xl p-5 sm:p-10 shadow-xl border overflow-x-auto'>
                    <div className='relative min-w-[800px]'>

                        <div className='absolute top-7 left-0 w-full h-[3px] bg-gray-200 rounded-full' />
                        <motion.div
                            animate={{ width: `${progressPercentage}%` }}
                            transition={{ duration: 0.6 }}
                            className="absolute top-7 left-0 h-[3px] bg-black rounded-full"
                        />
                        <div className='relative flex justify-between'>
                            {/* each step circle, done, active or locked */}
                            {STEPS.map((s, index) => {
                                // done, current, or still locked
                                const completed = s.id < activeStep || (isLive && s.id == 8)
                                const active = s.id == activeStep
                                const locked = s.id > activeStep

                                return (
                                    <motion.div
                                        key={s.id}
                                        whileHover={!locked ? { scale: 1.1 } : {}}
                                        onClick={() => goToStep(s)}
                                        className={`flex flex-col items-center z-10 ${locked ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
                                    >
                                        <div
                                            className={`w-14 h-14 rounded-full flex items-center justify-center border-2 transition-all
                                                     ${completed
                                                    ? "bg-black text-white border-black"
                                                    : active
                                                        ? "border-black bg-white"
                                                        : "border-gray-300 text-gray-400 bg-white"
                                                }`}
                                        >
                                            {/* tick if done, lock if locked, else number */}
                                            {
                                                completed ? (
                                                    <Check size={20} />
                                                ) : locked ? (
                                                    <Lock size={20} />
                                                ) : (
                                                    s.id
                                                )
                                            }

                                        </div>
                                        <p className='mt-3 text-sm font-semibold text-center'>{s.title}</p>

                                    </motion.div>
                                )
                            })}
                        </div>
                    </div>
                </div>

                {/* step 4, documents rejected */}
                {
                    activeStep == 4 && userData?.partnerStatus === "rejected" && (
                        <RejectionCard
                            title="Partner Rejected"
                            reason={userData.rejectionReason}
                            actionLabel={`Review and Update`}
                            onAction={() => {
                                router.push("/partner/onboarding/vehicle")
                            }}
                        />
                    )

                }

                {/* step 4, documents under review */}
                {
                    activeStep == 4 && userData?.partnerStatus === "pending" && (
                        <StatusCard
                            icon={<Clock size={18} />}
                            title={"Documents under review"}
                            desc={"Admin is verifying your documents."}
                        />
                    )
                }



                {/* step 5, video KYC states */}
                {
                    activeStep==5 && (
                    userData?.videoKycStatus === "approved" ? (
                        <StatusCard
                            icon={<Check size={18} />}
                            title={"video kyc approved"}
                            desc={"You can now proceed to pricing."}
                        />
                    // KYC rejected, can request again
                    ) :   userData?.videoKycStatus === "rejected" ? (
                        <RejectionCard
                            title="Video KYC Rejected"
                            reason={userData?.videoKycRejectionReason}
                            actionLabel={requestLoading?"Requesting...":"Request Again"}
                            onAction={async ()=>{
                                setRequestLoading(true)
                              try {
                                await axios.post("/api/partner/video-kyc/request")
                              } catch (error) {
                              } finally {
                                setRequestLoading(false)
                              }
                            }}
                        />
                    // admin started call, join button
                    ):   userData?.videoKycStatus === "in_progress" && userData?.videoKycRoomId ?(
                        <ActionCard
                        icon={<Video size={18}/>}
                        title={"Admin Started Video KYC"}
                        button={"Join Call"}
                        onclick={
                            ()=>router.push(`/video-kyc/${userData.videoKycRoomId}`)
                        }
                        />
                    ):
                    <StatusCard
                     icon={<Clock size={20} />}
                     title="Waiting for Admin"
                      desc="Admin will initiate Video KYC shortly."
                    />
                )

                
            
                }

                

{/* step 6, set pricing - clear button, not only the circle */}
{activeStep==6 && (
    <ActionCard
     icon={<Clock size={20} />}
        title="Set Your Pricing"
        button="Set Pricing"
        onclick={()=>setShowPricing(true)}
    />
)}
{/* step 8 but vehicle not approved yet, never a blank dashboard */}
{activeStep==8 && vehicleData && vehicleData.status!=="approved" && (
    <StatusCard
     icon={<Clock size={20} />}
        title="Final Review Pending"
        desc="Admin is reviewing your vehicle and pricing."
    />
)}
{/* step 7, pricing under review or rejected */}
{activeStep==7  && vehicleData?.status=="pending" && (
    <StatusCard
     icon={<Clock size={20} />}
        title="Pricing Under Review"
        desc="Admin is reviewing your pricing."
    />
)}
{activeStep==7  && vehicleData?.status=="rejected" && (
    <RejectionCard
      title="Pricing Rejected"
        reason={vehicleData.rejectionReason}
        actionLabel="Edit & Resubmit"
        onAction={() => setShowPricing(true)}
    />
)}

{/* step 8, partner is live */}
{activeStep==8 && vehicleData?.status=="approved" && (
    <motion.div
    initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-black text-white rounded-3xl p-10 shadow-2xl"
    >
        <h2 className='text-2xl font-bold'>
            🚀 You're Live
        </h2>

        <button
            onClick={() => router.push("/partner/bookings")}
            className='mt-6 bg-white text-black px-6 py-3 rounded-xl font-semibold flex items-center gap-2'>
         Go to Bookings <ArrowRight size={16}/>
        </button>

    </motion.div>
)}


          {/* earnings chart below */}
          <PartnerEarning/>
            </div>
          
          {/* pricing modal, hidden until opened */}
          <PricingModal
          open={showPricing}
          onClose={()=>{setShowPricing(false); handleGetPricing()}}
          data={vehicleData}
          />


        </div>
    )
}

export default PartnerDashboard
