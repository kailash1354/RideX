// one socket for the whole app
import { io, Socket } from "socket.io-client"

let socket:Socket|null=null
let wakePingDone=false

// socket server sleeps when idle, this ping wakes it early
// fire and forget: we do not wait, we do not show errors
export const wakeSocketServer=()=>{
    const url=process.env.NEXT_PUBLIC_SOCKET_SERVER_URL
    // no url, or already pinged on this page load: do nothing
    if(!url || wakePingDone)return
    wakePingDone=true
    // no-cors: we only need the ping to reach the server
    // we do not read the reply, so cors cannot block us
    fetch(`${url.replace(/\/$/,"")}/health`,{mode:"no-cors"}).catch(()=>{})
}

// ask our own app for a short signed pass
// pass proves who is logged in, socket server checks it
const fetchSocketToken=async():Promise<string|null>=>{
    try {
        // do not wait forever, socket must still try to connect
        const res=await Promise.race([
            fetch("/api/socket/token",{cache:"no-store"}),
            new Promise<null>((resolve)=>setTimeout(()=>resolve(null),4000))
        ])
        // not logged in, or no secret set yet: connect without pass
        if(!res || !res.ok)return null
        const data=await res.json()
        return typeof data?.token==="string" ? data.token : null
    } catch {
        // pass fetch failed, still connect the old way
        return null
    }
}

export const getSocket=()=>{
    // first socket call also wakes the sleeping server
    wakeSocketServer()
    // connect only the first time
    if(!socket){
        const url=process.env.NEXT_PUBLIC_SOCKET_SERVER_URL
        // no url set: still return a socket, it just never connects
        // pages also poll, so app keeps working without realtime
        socket=io(url || "http://localhost:0",{
            // fresh pass on every connect and every reconnect
            // so a 1 hour old pass never blocks reconnect
            auth:(cb:(data:object)=>void)=>{
                fetchSocketToken().then((token)=>cb({token}))
            },
            // server may be cold, retry with growing wait
            // 1s, 2s, 4s ... up to 10s, 10 tries in total
            reconnection:true,
            reconnectionAttempts:10,
            reconnectionDelay:1000,
            reconnectionDelayMax:10000,
            randomizationFactor:0.5,
            timeout:20000
        })
        socket.on("connect_error",()=>{})
    } else if(!socket.connected){
        // old socket gave up earlier, try again with a fresh pass
        socket.connect()
    }
  // later calls reuse same connection
  return socket
}

// logout: cut the connection and forget it
// next getSocket() makes a fresh one for the next user
export const disconnectSocket=()=>{
    // drop listeners too, old page handlers must not fire for next user
    socket?.removeAllListeners()
    socket?.disconnect()
    socket=null
}
