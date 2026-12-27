'use client'
// sends live location, shows nothing
import { getSocket, wakeSocketServer } from '@/lib/socket';
import React, { useEffect, useRef } from 'react'
import { useSelector } from 'react-redux'
import { RootState } from '@/redux/store'

function GeoUpdater({userId:propUserId}:{userId?:string}) {
    // id from prop on home, else from redux on every other page
    const { userData } = useSelector((state: RootState) => state.user)
    const userId = propUserId || userData?._id
    const isPartner = userData?.role === 'partner'

    const socketRef=useRef<any>(null)

    // app just loaded: wake the sleeping socket server once
    // runs even before login, so first booking is not slow
    useEffect(()=>{ wakeSocketServer() },[])

    // start watching location once user id is ready
    useEffect(()=>{
    if(!userId)return;

    // connect socket and tell server who this is
    // with secret set, server trusts the signed pass, not this id
    socketRef.current=getSocket()
    const socket=socketRef.current
    const sendIdentity=()=>socket.emit("identity",userId)
    // send now, and again on every reconnect
    // so server sleep / reconnect still knows this user
    sendIdentity()
    socket.on("connect",sendIdentity)

    // only partners share GPS, riders just need identity for accept events
    if(!isPartner || !navigator.geolocation){
        return ()=>{socket.off("connect",sendIdentity)}
    }
    let lastSent=0

     // location changed, send new point
     const watcher=navigator.geolocation.watchPosition(({coords})=>{
        // throttle: one db write every 5 seconds is enough
        if(Date.now()-lastSent<5000)return
        lastSent=Date.now()
        // send fresh lat/long to server over socket
        socketRef.current.emit("update-location",{
            userId,
            latitude:coords.latitude,
            longitude:coords.longitude

        })
     },(err)=>{
     },
     {
        enableHighAccuracy:true,
        maximumAge:5000
     }

    )

    // stop watching and remove listener when component closes
    return ()=>{
        navigator.geolocation.clearWatch(watcher)
        socket.off("connect",sendIdentity)
    }


    },[userId,isPartner])

  return null
}

export default GeoUpdater
