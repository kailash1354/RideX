'use client'
// sends live location, shows nothing
import { getSocket } from '@/lib/socket';
import React, { useEffect, useRef } from 'react'

function GeoUpdater({userId}:{userId:string}) {

    const socketRef=useRef<any>(null)
    
    // start watching location once user id is ready
    useEffect(()=>{
    if(!userId)return;
    if(!navigator.geolocation)return;
    
    // connect socket and tell server who this is
    socketRef.current=getSocket()
     socketRef.current.emit("identity",userId)
  
     // location changed, send new point
     const watcher=navigator.geolocation.watchPosition(({coords})=>{
        // send fresh lat/long to server over socket
        socketRef.current.emit("update-location",{
            userId,
            latitude:coords.latitude,
            longitude:coords.longitude

        })
     },(err)=>{
        console.log(err)
     },
     {
        enableHighAccuracy:true,
        maximumAge:5000
     }
    
    )

    // stop watching when component closes
    return ()=>{navigator.geolocation.clearWatch(watcher)}


    },[userId])

  return null
}

export default GeoUpdater
