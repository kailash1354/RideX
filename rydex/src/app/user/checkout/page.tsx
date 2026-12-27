// checkout page, booking and payment live in CheckOutContent
import CheckOutContent from '@/components/CheckOutContent'
import React, { Suspense } from 'react'

function page() {
  // Suspense because checkout reads URL params
  return (
   <Suspense fallback={<div className="min-h-screen bg-zinc-100 flex items-center justify-center"><div className="w-12 h-12 rounded-full border-2 border-zinc-300 border-t-zinc-900 animate-spin"/></div>}>
     <CheckOutContent/>
   </Suspense>
    
  )
}

export default page
