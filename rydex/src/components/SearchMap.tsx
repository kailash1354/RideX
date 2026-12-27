'use client'
// map with pickup, drop and route
import React, { useEffect, useRef, useState } from 'react'
import L from "leaflet"
import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet'
import axios from 'axios'
import { AnimatePresence, motion } from 'motion/react'
import { MapPin, Navigation2 } from 'lucide-react'

type props = {
  pickUp: string,
  drop: string,
  // address text plus pin coordinates go up together
  // parent must search / book with the dragged pin, not old url coords
  onChange: (p: string, d: string, pickUpLat?: number, pickUpLon?: number, dropLat?: number, dropLon?: number) => void,
  onDistance: (d: number) => void,
  // coords picked on book page, map starts exactly there
  initialPickUpCoords?: [number, number],
  initialDropCoords?: [number, number]
}

// zoom map so both markers show
function FitBounds({ p1, p2 }: { p1: [number, number], p2: [number, number] }) {
  const map = useMap()
  // refit map whenever either marker moves
  useEffect(() => {
    map.invalidateSize()
    map.fitBounds([p1, p2], { padding: [72, 72], maxZoom: 15, animate: true, duration: 1 })
  }, [p1, p2, map])
  return null
}


// custom pickup pin with label, built as html
const pickUpIcon = new L.DivIcon({
  html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 6px 18px rgba(0,0,0,0.22))">
      <div style="
        background:#0a0a0a;color:#fff;
        padding:5px 14px;border-radius:100px;
        font-size:10px;font-weight:800;letter-spacing:0.14em;
        text-transform:uppercase;white-space:nowrap;
        font-family:-apple-system,system-ui,sans-serif;
        box-shadow:0 2px 12px rgba(0,0,0,0.25);
      ">PICKUP</div>
      <div style="width:2px;height:10px;background:#0a0a0a;opacity:0.4"></div>
      <div style="
        width:13px;height:13px;background:#0a0a0a;border-radius:50%;
        border:3px solid #fff;
        box-shadow:0 0 0 2px rgba(0,0,0,0.15), 0 3px 10px rgba(0,0,0,0.3);
      "></div>
    </div>`,
  className: "",
  iconSize: [90, 58],
  iconAnchor: [45, 58]
})

// same pin style for drop point
const dropIcon = new L.DivIcon({
  html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 6px 18px rgba(0,0,0,0.22))">
      <div style="
        background:#0a0a0a;color:#fff;
        padding:5px 14px;border-radius:100px;
        font-size:10px;font-weight:800;letter-spacing:0.14em;
        text-transform:uppercase;white-space:nowrap;
        font-family:-apple-system,system-ui,sans-serif;
        box-shadow:0 2px 12px rgba(0,0,0,0.25);
      ">Drop</div>
      <div style="width:2px;height:10px;background:#0a0a0a;opacity:0.4"></div>
      <div style="
        width:13px;height:13px;background:#0a0a0a;border-radius:50%;
        border:3px solid #fff;
        box-shadow:0 0 0 2px rgba(0,0,0,0.15), 0 3px 10px rgba(0,0,0,0.3);
      "></div>
    </div>`,
  className: "",
  iconSize: [90, 58],
  iconAnchor: [45, 58]
})




function SearchMap({ pickUp, drop, onChange, onDistance, initialPickUpCoords, initialDropCoords }: props) {

  // p1 pickup point, p2 drop point, route is road line
  const [p1, setP1] = useState<[number, number]>()
  const [p2, setP2] = useState<[number, number]>()
  const [route, setRoute] = useState<[number, number][]>([])
  const [km, setKm] = useState<number | null>(0)
  // ready hides loading screen over map
  const [ready, setReady] = useState(false)
  // text pair we just sent up after a drag
  // effect below must not geocode it again and snap the pin back
  const lastDraggedRef = useRef("")
  // turn place name into lat and lon
  const geoCoding = async (q: string): Promise<[number, number] | null> => {
    try {
      const { data } = await axios.get("https://api.geoapify.com/v1/geocode/autocomplete", {
  params: {
    text: q.trim(),
    apiKey: process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY,
    filter: "countrycode:in", // India only
    limit: 1
  }
})
      if (!data.features?.length) return null
      // api gives lon first, leaflet wants lat first
      const [lon, lat] = data.features[0].geometry?.coordinates ?? []
      if (lat == null || lon == null) return null
      return [lat, lon];
    } catch (error) {
      return null
    }
  }

  // opposite: point on map to readable address
  const reverseGeoCoding=async (lat:number,lon:number)=>{
    try {
    const {data}=await axios.get("https://api.geoapify.com/v1/geocode/reverse",{
          params:{
            lat,
            lon,
            apiKey:process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY,
            filter:"countrycode:in"
          }
        })
        
       if(!data.features?.length)return undefined;
        const p=data.features[0].properties
        // join address parts, skip empty ones
        return [p.name,p.street,p.city,p.state,p.country].filter(Boolean).join(",")
    } catch (error) {
      // address lookup failed, dragged coords still count
      return undefined
    }
  }

  // get road route and km from OSRM
  const loadRoute = async (p: [number, number], d: [number, number]) => {
    try {
      const { data } = await axios.get(`https://router.project-osrm.org/route/v1/driving/${p[1]},${p[0]};${d[1]},${d[0]}?overview=full&geometries=geojson`)
      if (!data.routes?.length) return;
      // flip each route point to lat,lon for leaflet
      setRoute(data.routes[0].geometry.coordinates.map(([lon, lat]: number[]) => [lat, lon]))
      // distance comes in meters, show in km
      const distKm = +((data.routes[0].distance) / 1000).toFixed(2)
      setKm(distKm)
      // parent needs km for fare calculation
      onDistance(distKm)
    } catch (error) {
    }
  }

  // drag marker, get new address and route
  const dragPickUp = async (lat: number, lon: number) => {
    const addr=await reverseGeoCoding(lat,lon)
    setP1([lat, lon])
    if (p2) {
      loadRoute([lat, lon], p2)
    }
    // send new address AND dragged coords up to parent
    // remember this text pair so effect does not re-geocode it
    const nextPickUp = addr || pickUp
    lastDraggedRef.current = `${nextPickUp}|${drop}`
    onChange?.(nextPickUp, drop, lat, lon, p2?.[0], p2?.[1])
  }
  // same flow when drop marker is dragged
  const dragDrop = async (lat: number, lon: number) => {
    const addr=await reverseGeoCoding(lat,lon)
    setP2([lat, lon])
    if (p1) {
      loadRoute(p1, [lat, lon])
    }
    // send new address AND dragged coords up to parent
    const nextDrop = addr || drop
    lastDraggedRef.current = `${pickUp}|${nextDrop}`
    onChange?.(pickUp, nextDrop, p1?.[0], p1?.[1], lat, lon)
  }




  // pickup or drop text changed, rebuild map points
  useEffect(() => {
    // this text came from dragging a pin, pins are already right
    if (lastDraggedRef.current === `${pickUp}|${drop}`) return
    setReady(false)
    if (pickUp && drop) {
      let cancelled = false
      ;(async () => {
        // use coords from book page if they look real
        // geocoding the text again can land on a different spot
        const ok = (c?: [number, number]) =>
          !!c && Number.isFinite(c[0]) && Number.isFinite(c[1]) && (c[0] !== 0 || c[1] !== 0)
        const a = ok(initialPickUpCoords) ? initialPickUpCoords! : await geoCoding(pickUp)
        const b = ok(initialDropCoords) ? initialDropCoords! : await geoCoding(drop)
        if (cancelled) return
        // address not found, drop the loading cover anyway
        if (!a || !b) {
          setReady(true)
          return
        }
        await loadRoute(a, b)
        if (cancelled) return
        setP1(a)
        setP2(b)
        setReady(true)
      })()
      return () => { cancelled = true }
    }
  }, [pickUp, drop])


  return (
    <div className='relative h-full w-full bg-zinc-100'>
      <MapContainer
        style={{ width: "100%", height: "100%" }}
        center={p1 ?? [0, 0]}
        zoom={13}
        zoomControl={false}
      >


        {/* map tiles from openstreetmap */}
        <TileLayer

          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />

        {p1 && p2 && <FitBounds p1={p1} p2={p2} />}

        {/* draggable pickup marker */}
        {p1 && <Marker
          position={p1}
          icon={pickUpIcon}
          draggable
          eventHandlers={{
            dragend: e => {
              const m = e.target.getLatLng()
              dragPickUp(m.lat, m.lng)
            }
          }}
        />}
        {p2 && <Marker
          position={p2}
          icon={dropIcon}
          draggable
          eventHandlers={{
            dragend: e => {
              const m = e.target.getLatLng()
              dragDrop(m.lat, m.lng)
            }
          }}
        />}

        {/* road route line between markers */}
        {route.length > 0 && (
          <>
            <Polyline positions={route} pathOptions={{ color: "#0a0a0a", weight: 4, lineCap: "round", lineJoin: "round" }} />

          </>
        )}

      </MapContainer>

      {/* loading cover till route is ready */}
      <AnimatePresence>
        {!ready && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0 z-[999] bg-white/90 backdrop-blur-md flex flex-col items-center justify-center gap-4"
          >
            <div className='relative w-14 h-14 flex items-center justify-center'>
              <motion.div
               animate={{ rotate: 360 }}
                transition={{ duration: 1.1, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 rounded-full border-2 border-transparent border-t-zinc-900"
              />
               <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
                className="absolute inset-2 rounded-full border border-transparent border-t-zinc-300"
               />
               <MapPin  size={15} className="text-zinc-800" />
            </div>
            <div className='text-center'>
              <p className='text-zinc-900 text-xs font-black tracking-[0.22em] uppercase'>Loading Map</p>
              <p className='text-zinc-400 text-[10px] font-medium tracking-wider mt-0.5'>Plotting your route…</p>
            </div>

          </motion.div>

        )}
      </AnimatePresence>

      {/* distance and rough time badge */}
      <AnimatePresence>
        {ready && km!==null && (
          <motion.div
           initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="absolute bottom-20 left-4 z-[500] flex items-center gap-2 bg-white border border-zinc-200 px-3.5 py-2 rounded-xl shadow-lg"
          >
            <Navigation2 size={13} className="text-zinc-900"/>
            <span className='text-zinc-900 text-xs font-bold'>{km} km</span>
            <span className='w-px h-3 bg-zinc-200'/>
            {/* rough time at 25 km per hour, min 3 min */}
            <span> ~{Math.max(3, Math.round((km / 25) * 60))} min</span>

          </motion.div>
        )}
      </AnimatePresence>


    </div>
  )
}

export default SearchMap
