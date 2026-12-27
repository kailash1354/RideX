'use client'
// keep a page fresh without manual refresh
// runs the fetch on a timer and when tab gets focus again
import { useEffect, useRef } from 'react'

export function useAutoRefresh(fetchFn: () => void, ms = 10000) {
    // always call the newest fetch, no stale closure
    const ref = useRef(fetchFn)
    ref.current = fetchFn

    useEffect(() => {
        const tick = () => { if (!document.hidden) ref.current() }
        const timer = setInterval(tick, ms)
        // coming back to the tab also refreshes right away
        window.addEventListener('focus', tick)
        document.addEventListener('visibilitychange', tick)
        return () => {
            clearInterval(timer)
            window.removeEventListener('focus', tick)
            document.removeEventListener('visibilitychange', tick)
        }
    }, [ms])
}
