'use client'
// give the login session to the whole app
import { SessionProvider } from 'next-auth/react'
import React, { ReactNode } from 'react'

function Provider({children}:{children:ReactNode}) {
  return (
   // now any page can read login session
   <SessionProvider>
    {children}
   </SessionProvider>
  )
}

export default Provider
