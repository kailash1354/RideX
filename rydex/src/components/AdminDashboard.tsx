'use client'
// admin home, partner counts and pending reviews
import axios from 'axios'
import { CheckCircle2, Clock, LogOut, Settings, Truck, User, Users, Video, XCircle } from 'lucide-react'
import { signOut } from 'next-auth/react'
import Image from 'next/image'
import React, { useEffect, useState } from 'react'
import Kpi from './Kpi'
import TabButton from './TabButton'
import { AnimatePresence } from 'motion/react'
import { motion } from "motion/react"
import ContentList from './ContentList'
import AdminEarning from './AdminEarning'
// counts shown in top cards
type Stats = {
  totalApprovedPartners: number
  totalPartners: number
  totalPendingPartners: number
  totalRejectedPartners: number
}

// three review tabs
type Tab = "partner" | "kyc" | "vehicle"
function AdminDashboard() {
  // stats, active tab, three pending lists
  const [stats, setStats] = useState<Stats | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>("partner")
  const [partnerReviews, setPartnerReviews] = useState<any>()
  const [pendingkyc, setPendingkyc] = useState<any>()
  const [vehicleReviews, setVehicleReviews] = useState<any>()
  // stats and pending lists come in one call
  const handleGetData = async () => {
    try {
      // one call gives stats and pending lists
      const { data } = await axios.get("/api/admin/dashboard")
      setStats(data.stats)
      setPartnerReviews(data.pendingPartnersReviews)
      setVehicleReviews(data.pendingVehicles)
    } catch (error) {
      console.log(error)
    }
  }
  // video KYC list comes from its own API
  const handleGetPendingKYC = async () => {
    try {
      // pending video KYC list
      const { data } = await axios.get("/api/admin/video-kyc/pending")
      setPendingkyc(data)
    } catch (error) {
      console.log(error)
    }
  }

  // load both lists when page opens
  useEffect(() => {
    handleGetPendingKYC()
    handleGetData()
  }, [])
  // logout, back to public home
  const handleLogOut = async () => {
    await signOut({ callbackUrl: "/" })
  }
  return (
    <div className='min-h-screen bg-linear-to-br from-gray-100 to-gray-200'>
      {/* top bar with logo */}
      <div className='sticky top-0 bg-white/80 backdrop-blur-lg border-b z-40'>
        <div className='max-w-7xl mx-auto h-16 px-6 flex items-center justify-between'>
          <div className='flex items-center gap-3'>
            <Image src={"/logo.png"} alt='logo' width={44} height={44} priority />

          </div>

          <div className='flex items-center gap-2'>
            <div className='flex items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-black text-white'>
              <User size={14} />
              Admin Dashboard
            </div>
            {/* logout, else admin is stuck here */}
            <button onClick={handleLogOut} className='flex items-center gap-2 text-xs px-3 py-1.5 rounded-full border border-gray-300 bg-white hover:bg-gray-100'>
              <LogOut size={14} />
              Logout
            </button>
          </div>
        </div>
      </div>
      <main className='max-w-7xl mx-auto px-6 py-12 space-y-16'>
        {/* four partner count cards */}
        <div className='grid grid-cols-2 sm:grid-cols-4 gap-6'>
          <Kpi label="Total Partners" value={stats?.totalPartners} icon={<Users />} variant={"totalPartners"} />
          <Kpi label="Approved Partners" value={stats?.totalApprovedPartners} icon={<CheckCircle2 />} variant={"approved"} />
          <Kpi label="Pending Partners" value={stats?.totalPendingPartners} icon={<Clock />} variant={"pending"} />
          <Kpi label="Rejected Partners" value={stats?.totalRejectedPartners} icon={<XCircle />} variant={"rejected"} />
        </div>


        {/* review tabs with pending counts */}
        <div className='bg-white rounded-2xl p-2 shadow-lg border border-gray-100 flex flex-wrap gap-2'>
          <TabButton
            active={activeTab == "partner"}
            count={partnerReviews?.length ?? 0}
            icon={<Users size={15} />}
            onClick={() => setActiveTab("partner")}
          >
            Pending Partner Reviews
          </TabButton>

          <TabButton
            active={activeTab == "kyc"}
            count={pendingkyc?.length ?? 0}
            icon={<Video size={15} />}
            onClick={() => setActiveTab("kyc")}
          >
            Pending Video KYC
          </TabButton>

          <TabButton
            active={activeTab == "vehicle"}
            count={vehicleReviews?.length ?? 0}
            icon={<Truck size={15} />}
            onClick={() => setActiveTab("vehicle")}
          >
            Pending Vehicle Reviews
          </TabButton>
        </div>
        {/* list changes with active tab */}
        <AnimatePresence mode='wait'>
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-3"
          >
{/* partners, KYC or vehicles list */}
{activeTab=="partner"&& <ContentList data={partnerReviews ?? []} type={"partner"}/>}
{activeTab=="kyc"&& <ContentList data={pendingkyc ?? []} type={"kyc"}/>}
{activeTab=="vehicle"&& <ContentList data={vehicleReviews ?? []} type={"vehicle"}/>}
          </motion.div>
        </AnimatePresence>

      {/* earnings chart below */}
      <AdminEarning/>

      </main>


    </div>
  )
}

export default AdminDashboard
