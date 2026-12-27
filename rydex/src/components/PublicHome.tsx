'use client'
// home page before login
import React, { useState } from 'react'
import HeroSection from './HeroSection'
import VehicleSlider from './VehicleSlider'
import AuthModal from './AuthModal'

function PublicHome() {
 // open login when hero asks for it
 // true means login popup is on screen
 const [authOpen,setAuthOpen]=useState(false)
  return (
    <>
      <HeroSection onAuthRequired={()=>setAuthOpen(true)}/>
      <VehicleSlider/>
      {/* login popup, hidden till authOpen is true */}
      <AuthModal open={authOpen} onClose={()=>setAuthOpen(false)}/>
    </>
  )
}

export default PublicHome
