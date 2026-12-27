// one socket for the whole app
import { io, Socket } from "socket.io-client"

let socket:Socket|null=null
export const getSocket=()=>{
    // connect only the first time
    if(!socket){
        const url=process.env.NEXT_PUBLIC_SOCKET_SERVER_URL
        // no url set: still return a socket, it just never connects
        // pages also poll, so app keeps working without realtime
        socket=io(url || "http://localhost:0",{reconnectionAttempts:10,timeout:10000})
        socket.on("connect_error",()=>{})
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
