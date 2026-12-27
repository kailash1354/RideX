'use client'
// preview of an uploaded document for admin review
import axios from 'axios'
import React, { useEffect, useState } from 'react'

function DocPreview({label,url,docId,field}:any) {
    // private doc url comes from server, signed for short time
    const [signedUrl,setSignedUrl]=useState("")
    const [loading,setLoading]=useState(!!docId && !!field)
    const [failed,setFailed]=useState(false)

    useEffect(()=>{
        // no doc id means old way, use url given by parent
        if(!docId || !field){
            setLoading(false)
            return
        }
        let cancelled=false
        setLoading(true)
        setFailed(false)
        axios.get("/api/docs/signed-url",{params:{docId,field}})
            .then(({data})=>{
                if(!cancelled) setSignedUrl(data?.url || "")
            })
            .catch(()=>{
                if(!cancelled) setFailed(true)
            })
            .finally(()=>{
                if(!cancelled) setLoading(false)
            })
        return ()=>{cancelled=true}
    },[docId,field])

    // signed url first, old url only as backup if server call fails
    const displayUrl=signedUrl || (failed || !docId ? url : "")
    // check file type, ignore query part of signed url
    const cleanUrl=(displayUrl || "").split("?")[0]
    const isImage=cleanUrl.match(/\.(jpg|jpeg|png|webp|gif)$/i)
    const isPdf=cleanUrl.toLowerCase().endsWith(".pdf")
  return (
    <div className='bg-gray-50 rounded-2xl border overflow-hidden shadow-sm'>
      <div className='px-4 py-2 border-b text-sm font-semibold'>
        {label}
      </div>
      {/* image, pdf, loading, or not uploaded text */}
      <div className='h-52 flex items-center justify-center bg-white'>
{loading && <span className='text-xs text-gray-400'>Loading...</span>}

{!loading && !displayUrl && <span className='text-xs text-gray-400'>Image Not Uploaded</span>}

{!loading && isImage && <img src={displayUrl} className='w-full h-full object-cover'/>}

{!loading && isPdf && <iframe src={displayUrl} className='w-full h-full'/>}

      </div>
      {/* open full document link */}
      {displayUrl && (
    <a
    href={displayUrl}
    target="_blank"
    rel="noreferrer"
    className="block text-center text-xs py-2 font-medium hover:bg-gray-100"
    >Open Full Document</a>
)}

    </div>
  )
}

export default DocPreview
