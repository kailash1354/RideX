// checkout page, booking and payment live in CheckOutContent
import CheckOutContent from '@/components/CheckOutContent'
import React, { Suspense } from 'react'

function page() {
  // Suspense because checkout reads URL params
  return (
   {/* loading text till checkout ready */}
   <Suspense fallback={<div>Loading...</div>}>
     <CheckOutContent/>
   </Suspense>
    
  )
}

export default page
