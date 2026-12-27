'use client'
// earnings chart for admin, same as partner one
import axios from 'axios'
import { BarChart2, Star, TrendingDown, TrendingUp, Zap } from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { useAutoRefresh } from '@/hooks/useAutoRefresh'
import { AnimatePresence, motion } from "motion/react"
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, XAxis, YAxis } from 'recharts'

// one day earning entry
type Earning = {
    date: string,
    earnings: number
}
function AdminEarning() {
    // last 7 days data for chart
    const [earningData, setEarningData] = useState<Earning[]>([])
    // load earnings when page opens
    const fetchEarning = async () => {
            try {
                // admin earnings from backend
                const { data } = await axios.get("/api/admin/earning")
                const last7DaysData: Earning[] = data.slice(-7) // last 7 days only
                setEarningData(last7DaysData)
            } catch (error) {
            }
        }
    useEffect(() => { fetchEarning() }, [])
    // ride completes -> chart updates on its own
    useAutoRefresh(fetchEarning,60000)


    // total, average, best day, all worked out here
    const total = earningData.reduce((a, d) => a + d.earnings, 0)
    // average, best day and today vs yesterday
    const avg = earningData.length ? Math.round(total / earningData.length) : 0
    const max = earningData.length ? Math.max(...earningData.map((d) => d.earnings)) : 0
    const bestDay = earningData.find(d => d.earnings === max)
    const today = earningData[earningData.length - 1]
    const yesterDay = earningData[earningData.length - 2]
    const delta = today && yesterDay ? today.earnings - yesterDay.earnings : 0
    const deltaPositive = delta >= 0
    // percent change from yesterday
    const deltaPct = yesterDay?.earnings ? Math.abs(Math.round((delta / yesterDay.earnings) * 100)) : 0;


    // rupee format with commas
    const fmt = (n: number) => {
        return "₹" + n.toLocaleString()
    }

    // three small metric cards data
    const metrics = [
        {
            label: "Best Day",
            value: fmt(max),
            // date is YYYY-MM-DD, show only MM-DD
            sub: bestDay?.date ? bestDay.date.slice(5) : "—",
            icon: <Star size={14} />,
            color: "text-violet-600",
            bg: "bg-violet-50",
        },
        {
            label: "Daily Avg",
            value: fmt(avg),
            sub: "per day",
            icon: <BarChart2 size={14} />,
            color: "text-blue-600",
            bg: "bg-blue-50",
        },
        {
            label: "Today",
            value: today ? fmt(today.earnings) : "—",
            sub: today && yesterDay
                ? `${deltaPositive ? "+" : ""}${fmt(delta)} vs yesterday`
                : "—",
            icon: <Zap size={14} />,
            color: "text-emerald-600",
            bg: "bg-emerald-50",
        },
    ];


    return (
        <div className='bg-white rounded-3xl border border-gray-100 shadow-sm p-6 w-full'>
            {/* heading and weekly total */}
            <div className='flex items-start justify-between mb-6 flex-wrap gap-4'>
                <div>
                    <span className='inline-block text-[11px] font-semibold tracking-widest uppercase text-blue-600 bg-blue-50 px-3 py-1 rounded-full mb-2'>
                        Admin Dashboard
                    </span>
                    <h2 className='text-xl font-bold text-gray-900 tracking-tight'>
                        Daily Earnings
                    </h2>
                    <p className='text-sm text-gray-400 mt-0.5'>
                        Last 7 days performance
                    </p>
                </div>
                <div className='text-right'>
                    <p className='text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-1'>
                        Weekly total
                    </p>
                    <motion.div
                        key={total}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-3xl font-bold text-gray-900 font-mono tracking-tight"
                    >
                        {fmt(total)}
                    </motion.div>

                    {/* up or down vs yesterday */}
                    <div className={`flex items-center justify-end gap-1 text-xs font-semibold mt-1 ${deltaPositive ? "text-emerald-600" : "text-rose-500"
                        }`}>
                        {deltaPositive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                        <span>{deltaPct}% vs yesterday</span>

                    </div>
                </div>
            </div>
            {/* best day, average, today cards */}
            <div className='grid grid-cols-1 min-[420px]:grid-cols-3 gap-3 mb-6'>
                {metrics.map((m, i) => (
                    <motion.div
                        key={m.label}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.07, duration: 0.4 }}
                        className="bg-gray-50 rounded-2xl p-4"
                    >

                        <div className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider mb-2 ${m.color}`}>
                            <span className={`${m.bg} p-1 rounded-lg ${m.color}`}>{m.icon}</span>
                            {m.label}
                        </div>
                        <p className='text-lg font-bold text-gray-900 font-mono leading-none'>{m.value}</p>
                        <p className='text-[11px] text-gray-400 mt-1'>{m.sub}</p>

                    </motion.div>
                ))}
            </div>

            {/* bar chart, one bar per day */}
            <AnimatePresence>
                <motion.div
                    initial={{ opacity: 0, scaleY: 0.92 }}
                    animate={{ opacity: 1, scaleY: 1 }}
                    transition={{ duration: 0.45, ease: "easeOut" }}
                    className="h-56"
                >
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={earningData}
                            barCategoryGap={"30%"}
                        >
                            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                            {/* dates below, rupees on side */}
                            <XAxis
                                dataKey="date"
                                tickFormatter={(d: string) => d.slice(5)}
                                tick={{ fontSize: 11, fill: "#9ca3af", fontWeight: 500 }}
                                axisLine={false}
                                tickLine={false}
                            />

                            {/* rupees axis, short labels like 2k */}
                            <YAxis
                                tick={{ fontSize: 11, fill: "#9ca3af" }}
                                axisLine={false}
                                tickLine={false}
                                tickFormatter={(v) => "₹" + (v >= 1000 ? (v / 1000).toFixed(0) + "k" : v)}
                            />
                            {/* earning bars */}
                            <Bar
                                dataKey="earnings" radius={[8, 8, 3, 3]}
                            >
                                // today green, best day purple, rest light blue
                                {earningData.map((d, i) => {

                                    const isToday = i === earningData.length - 1;
                                    const isBest = d.earnings === max && !isToday;
                                    return (
                                        <Cell
                                            key={`cell-${i}`}
                                            fill={
                                                isToday
                                                    ? "#10b981"
                                                    : isBest
                                                        ? "#8b5cf6"
                                                        : "#bfdbfe"
                                            }
                                        />
                                    )
                                })}

                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </motion.div>

            </AnimatePresence>


        </div>
    )
}

export default AdminEarning
