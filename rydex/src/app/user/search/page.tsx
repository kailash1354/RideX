// search page, main work is in SearchPage
import SearchPage from '@/components/SearchPage'
import React, { Suspense } from 'react'

function page() {
  // Suspense because it reads search params
  return (
    <Suspense fallback={<div>Loading...</div>}>
        <SearchPage/>
    </Suspense>
  )
}

export default page
