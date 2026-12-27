'use client'
// load my profile into redux, keep it fresh
import { setUserData } from '@/redux/userSlice'
import { useAutoRefresh } from '@/hooks/useAutoRefresh'
import axios from 'axios'
import React, { useCallback, useEffect } from 'react'
import { useDispatch } from 'react-redux'

function useGetMe(enabled:boolean) {
   const dispatch=useDispatch()

   const getMe=useCallback(async ()=>{
     if(!enabled)return
     try {
       const {data}=await axios.get("/api/user/me")
       dispatch(setUserData(data))
     } catch (error) {
       // session gone or server down, retry on next poll tick
     }
   },[enabled,dispatch])

 useEffect(()=>{
     if(!enabled){
        // logged out: clear old profile so nav/geo stop using it
        dispatch(setUserData(null))
        return
    }
    getMe()
 },[enabled,getMe])

 // admin approves partner/KYC -> dashboard updates on its own
 useAutoRefresh(()=>{ if(enabled) getMe() },15000)
}

export default useGetMe
