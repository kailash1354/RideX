'use client'
// load my data if I am logged in
import { useSession } from 'next-auth/react'
import React from 'react'
import useGetMe from './hooks/useGetMe'

function InitUser() {
   
const {status}=useSession()
// only load profile when logged in
useGetMe(status=="authenticated")
return null
}

export default InitUser
