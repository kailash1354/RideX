'use client'
// load my profile into redux
import { setUserData } from '@/redux/userSlice'
import axios from 'axios'
import React, { useEffect } from 'react'
import { useDispatch } from 'react-redux'

function useGetMe(enabled:boolean) {
   const dispatch=useDispatch()
   
 useEffect(()=>{
     // not logged in, skip the api call
     if(!enabled){
        return
    }
const getMe=async ()=>{
    try {
    // ask server who am i
    const {data}=await axios.get("/api/user/me")
    // save it, now the app can use it
    dispatch(setUserData(data))
    } catch (error) {
        console.log(error)
    }
 
}
getMe()
 },[enabled])
}

export default useGetMe
