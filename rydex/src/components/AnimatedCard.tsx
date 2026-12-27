'use client'
// card that lifts a bit on hover
import React from 'react'
import {motion} from "motion/react"
// title, icon, and content inside
function AnimatedCard({title,icon,children}:any) {
  return (
    <motion.div 
     whileHover={{ y: -4 }}
      className="bg-white rounded-4xl p-8 shadow-xl space-y-6"
    >
        {/* card heading */}
        <div className='flex items-center gap-2 font-semibold'>
            {icon}
            {title}
        </div>
        {children}
      
    </motion.div>
  )
}

export default AnimatedCard
