'use client'
// partner sets vehicle price and photo here
import { IVehicle } from '@/models/vehicle.model'
import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from "motion/react"
import { ImagePlus, IndianRupee } from 'lucide-react'
import { img } from 'motion/react-client'
import axios from 'axios'
import { useRouter } from 'next/navigation'
// open state, close fn, saved vehicle data
type PropsType = {
    open: boolean,
    onClose: () => void,
    data: IVehicle | null
}

function PricingModal({ open, onClose, data }: PropsType) {
    // photo file and its preview
    const [image,setImage]=useState<File | null>(null)
    const [preview,setPreview]=useState<string | null>( null)
   // base fare, per km price, waiting charge
   const [baseFare,setBaseFare]=useState("")
    const [pricePerKM,setPricePerKM]=useState("")
    const [waitingCharge,setWaitingCharge]=useState("")
    const [loading,setLoading]=useState(false)
    const [err,setErr]=useState("")
    const router=useRouter()
    // fill the form if pricing already exists
    useEffect(()=>{
  if(data){
    setPreview(data?.imageUrl || null)
    setBaseFare(data.baseFare?.toString() || "")
     setPricePerKM(data.pricePerKM?.toString() || "")
      setWaitingCharge(data.waitingCharge?.toString() || "")
  }
    },[data])
    // save pricing on submit
    const handleSubmit=async ()=>{
        // fares must be real positive numbers
        const base=Number(baseFare), perKm=Number(pricePerKM), waiting=waitingCharge===""?0:Number(waitingCharge)
        if(!Number.isFinite(base)||base<=0||!Number.isFinite(perKm)||perKm<=0||!Number.isFinite(waiting)||waiting<0){
            setErr("enter valid fares, base and per km must be above 0")
            return
        }
        if(image && image.size>5*1024*1024){
            setErr("photo must be under 5MB")
            return
        }
        setErr("")
        setLoading(true)
        try {
            // photo too, so FormData, not JSON
            const formData=new FormData()
            formData.append("baseFare",baseFare)
            formData.append("waitingCharge",waitingCharge)
            formData.append("pricePerKM",pricePerKM)
            // photo only if partner picked a new one
            if(image){
              formData.append("image",image)  
            }

            // send pricing and photo to backend
            const {data}=await axios.post("/api/partner/onboarding/pricing",formData)
            setLoading(false)
            // saved, close the modal
            onClose()
        } catch (error:any) {
            setLoading(false)
            setErr(error.response?.data?.message || "could not save pricing, try again")
        }
    }
    // modal shows only when open
    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4"
                >
                    <motion.div
                    initial={{ scale: 0.85 }}
            animate={{ scale: 1 }}
            className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden"
                    >

                        {/* modal heading */}
                        <div className='p-6 border-b'>
                            <h2 className='text-xl font-bold'>Pricing and Vehicle Image </h2>
                        </div>

                        {/* photo upload box */}
                        <div className='p-6 space-y-6'>
                            <label htmlFor='imageLabel' className='relative h-44 border-2 border-dashed rounded-2xl flex items-center justify-center cursor-pointer'>
                               {!preview ?(
                                <ImagePlus size={28}/>):(
                                    <img src={preview} className='absolute inset-0 w-full h-full object-cover rounded-2xl'/>  
                               )}

                               {/* preview shows as soon as photo is picked */}
                               <input 
                               type='file' 
                               accept='image/*' 
                               id='imageLabel'
                               hidden 
                               onChange={(e)=>{
                                 if(e.target.files?.[0]){
                                     setImage(e.target.files[0])
                                     setPreview(URL.createObjectURL(e.target.files[0]))
                                 }
                               }}/>
                            </label>

{err && <p className="text-sm text-red-600 font-medium">{err}</p>}
{/* three price inputs */}
<div>
    <p className='text-sm font-semibold mb-1'>Base Fare</p>
    <div className='flex items-center gap-2 border rounded-xl px-4 py-3 bg-white'>
    <IndianRupee size={18}/>
    <input type="text" placeholder='base fare' value={baseFare} onChange={(e)=>setBaseFare(e.target.value)} className='w-full outline-none'/>
    </div>
</div>

<div>
    <p className='text-sm font-semibold mb-1'>Price Per KM</p>
    <div className='flex items-center gap-2 border rounded-xl px-4 py-3 bg-white'>
    <IndianRupee size={18}/>
    <input type="text" placeholder='price per KM' value={pricePerKM} onChange={(e)=>setPricePerKM(e.target.value)} className='w-full outline-none'/>
    </div>
</div>

<div>
    <p className='text-sm font-semibold mb-1'>Waiting Charge</p>
    <div className='flex items-center gap-2 border rounded-xl px-4 py-3 bg-white'>
    <IndianRupee size={18}/>
    <input type="text" placeholder='Waiting Charge' value={waitingCharge} onChange={(e)=>setWaitingCharge(e.target.value)} className='w-full outline-none'/>
    </div>
</div>

                        </div>

                        {/* cancel and save buttons */}
                        <div className='p-6 border-t flex gap-3'>
                            <button className='flex-1 border rounded-xl py-2' onClick={onClose}>Cancel</button>
                            <button 
                            className='flex-1 bg-black text-white rounded-xl py-2' 
                            onClick={handleSubmit}
                            disabled={loading}
                            >{loading?"Saving...":"Save"}</button>
                        </div>

                    </motion.div>

                </motion.div>
            )}

        </AnimatePresence>

    )
}

export default PricingModal
