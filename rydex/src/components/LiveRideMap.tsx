// live ride map, driver, pickup, drop, route
import { LatLngExpression } from 'leaflet'
import React, { useEffect, useRef, useState } from 'react'
import { MapContainer, Marker, Polyline, TileLayer } from 'react-leaflet'
import L from "leaflet"
import axios from 'axios'
// locations come from parent, stats go back up
type Props = {
    driverLocation: [number, number] | null,
    pickUpLocation: [number, number] | null,
    dropLocation: [number, number] | null,
    mapStatus: string,
    onStats:(data:{
        distanceToPickUp:number,
        etaToPickUp:number,
      distanceToDrop:number,etaToDrop:number
    })=>void
}

// custom markers, not the default leaflet pin
const pickUpIcon = new L.DivIcon({
    html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 4px 12px rgba(0,0,0,0.28))">
      <div style="background:#0a0a0a;color:#fff;padding:5px 13px;border-radius:100px;font-size:10px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;white-space:nowrap;font-family:system-ui">
        PICKUP
      </div>
      <div style="width:2px;height:9px;background:#0a0a0a"></div>
      <div style="width:10px;height:10px;background:#0a0a0a;border-radius:50%;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>
    </div>`,
    className: "",
    iconSize: [80, 50],
    iconAnchor: [40, 50],
})
// drop marker, same style as pickup
const dropIcon = new L.DivIcon({
    html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 4px 12px rgba(0,0,0,0.28))">
      <div style="background:#0a0a0a;color:#fff;padding:5px 13px;border-radius:100px;font-size:10px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;white-space:nowrap;font-family:system-ui">
        DROP
      </div>
      <div style="width:2px;height:9px;background:#0a0a0a"></div>
      <div style="width:10px;height:10px;background:#0a0a0a;border-radius:50%;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>
    </div>`,
    className: "",
    iconSize: [70, 50],
    iconAnchor: [35, 50],
})

// driver marker with car icon
const driverIcon = new L.DivIcon({
    html: `<div id="car-marker" style="
      width:52px; height:52px;
      display:flex; align-items:center; justify-content:center;
      transform-origin:center;
      transition: transform 0.3s cubic-bezier(0.34,1.56,0.64,1);
      filter: drop-shadow(0 6px 18px rgba(0,0,0,0.5));
    ">
      <div style="
        background:#0a0a0a;
        width:46px; height:46px;
        border-radius:50%;
        display:flex; align-items:center; justify-content:center;
        box-shadow:0 0 0 3px #fff,0 0 0 5px #0a0a0a,0 8px 28px rgba(0,0,0,0.5);
      ">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M5 11L6.5 6.5H17.5L19 11" stroke="white" stroke-width="1.6" stroke-linecap="round"/>
          <rect x="3" y="11" width="18" height="7" rx="2" stroke="white" stroke-width="1.6"/>
          <circle cx="7.5" cy="18.5" r="1.5" fill="white"/>
          <circle cx="16.5" cy="18.5" r="1.5" fill="white"/>
          <path d="M3 14H21" stroke="white" stroke-width="1" opacity="0.35"/>
        </svg>
      </div>
    </div>`,
    className: "",
    iconSize: [52, 52],
    iconAnchor: [26, 26],
})

function LiveRideMap({ driverLocation, dropLocation, pickUpLocation, mapStatus,onStats }: Props) {
    // route lines, driver to pickup and to drop
    const [routeToPickUp, setRouteToPickUp] = useState<[number, number][]>([])
    const [routeToDrop, setRouteToDrop] = useState<[number, number][]>([])
    // last route fetch: where driver was, when, which status
    // used to throttle OSRM calls, GPS updates come very often
    const lastFetchRef = useRef<{ lat: number, lon: number, time: number, status: string } | null>(null)
    // only the newest route reply may update the map
    const fetchSeqRef = useRef(0)
    // driver moved, so redo route and ETA
    useEffect(() => {
        // need all three points before routing
        if (!driverLocation || !pickUpLocation || !dropLocation) return;
        // ride over, no route needed
        if (mapStatus === "completed") { setRouteToPickUp([]); setRouteToDrop([]); return; }
        // throttle: refetch only if driver moved ~100m,
        // or 10s passed, or ride status changed
        const last = lastFetchRef.current
        if (last && last.status === mapStatus) {
            const movedMeters = Math.hypot(
                (driverLocation[0] - last.lat) * 111000,
                (driverLocation[1] - last.lon) * 111000 * Math.cos(driverLocation[0] * Math.PI / 180)
            )
            if (movedMeters < 100 && Date.now() - last.time < 10000) return
        }
        lastFetchRef.current = { lat: driverLocation[0], lon: driverLocation[1], time: Date.now(), status: mapStatus }
        const seq = ++fetchSeqRef.current
        const isStale = () => seq !== fetchSeqRef.current
        const [pLat, pLon] = pickUpLocation 
        const [dLat, dLon] = dropLocation 
        const [drLat, drLon] = driverLocation 

        // OSRM gives the road route, not a straight line
        const getRoute = async (startLat: number, startLon: number, endLat: number, endLon: number) => {
            const res = await axios.get(`https://router.project-osrm.org/route/v1/driving/${startLon},${startLat};${endLon},${endLat}?overview=full&geometries=geojson`)

            return res.data.routes?.[0]
        }

        // fetch both routes from OSRM
        const fetchRoutes = async () => {
            try {
                // driver coming to pickup, show both routes
                if (mapStatus === "arriving") {
                    const pickUpRoute = await getRoute(
                        drLat,
                        drLon,
                        pLat,
                        pLon
                    )
                    // ride route preview: pickup to drop
                    // was drop to driver, direction was reversed
                    const dropRoute = await getRoute(
                        pLat,
                        pLon,
                        dLat,
                        dLon
                    )

                    if (isStale()) return
                    // OSRM gives lon,lat, leaflet wants lat,lon
                    if (pickUpRoute) {
                        setRouteToPickUp(pickUpRoute.geometry.coordinates.map(([lon, lat]: number[]) => [lat, lon]))
                    }
                    if (dropRoute) {
                        setRouteToDrop(dropRoute.geometry.coordinates.map(([lon, lat]: number[]) => [lat, lon]))
                    }

                // send distance and ETA to parent panel
                onStats?.({
                    distanceToPickUp:(pickUpRoute?.distance ??0)/1000,
                  etaToPickUp:(pickUpRoute?.duration ??0)/60,
                  distanceToDrop:(dropRoute?.distance??0)/1000,
                  etaToDrop:(dropRoute?.duration??0)/60
                })



                // ride started, only drop route matters
                }else{
                    setRouteToPickUp([])
                    
                    // remaining route: driver to drop
                    // was drop to driver, direction was reversed
                    const dropRoute = await getRoute(
                        drLat,
                        drLon,
                        dLat,
                        dLon
                    )
                      if (isStale()) return
                      if (dropRoute) {
                        setRouteToDrop(dropRoute.geometry.coordinates.map(([lon, lat]: number[]) => [lat, lon]))
                    }
                     // pickup done, so pickup numbers are zero
                     onStats?.({
                    distanceToPickUp:0,
                  etaToPickUp:0,
                  distanceToDrop:(dropRoute?.distance??0)/1000,
                  etaToDrop:(dropRoute?.duration??0)/60
                })
                }
            } catch (error) {
            }
        }

        // run it now, effect reruns when driver moves
        fetchRoutes()

    }, [driverLocation,mapStatus])

// pickup marker only while driver is coming
const showPickMarker=mapStatus==="arriving"
// which lines to draw for this status
const showPickUpRoute=mapStatus==="arriving" && routeToPickUp.length>0
const showDropRoute=mapStatus!="completed" && routeToDrop.length>0

    // map fills the whole box
    return (
        <div className='relative h-full w-full bg-zinc-100'>
            <MapContainer
                style={{ width: "100%", height: "100%" }}
                center={(pickUpLocation ?? dropLocation ?? driverLocation ?? [20.5937, 78.9629]) as any}
                zoom={13}
                zoomControl={false}
            >


                {/* map tiles, the actual street map */}
                <TileLayer

                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />



                {/* pickup, drop and driver markers */}
                {showPickMarker && <Marker
                    position={pickUpLocation as any}
                    icon={pickUpIcon}


                />}
                {dropLocation && <Marker
                    position={dropLocation as any}
                    icon={dropIcon}

                />}
                {driverLocation && <Marker
                    position={driverLocation as any}
                    icon={driverIcon}

                />}
                
                {/* dashed line to pickup, solid line to drop */}
                {showPickUpRoute && (
                    <Polyline positions={routeToPickUp}  pathOptions={{ color: "#888", weight: 4, dashArray: "2 10", lineCap: "round"  }}/>
                )}
                 {showDropRoute && (
                    <Polyline positions={routeToDrop}  pathOptions={{ color: "#0a0a0a", weight: 4, lineCap: "round", lineJoin: "round" }}/>
                )}

            </MapContainer>



        </div>
    )
}

export default LiveRideMap
