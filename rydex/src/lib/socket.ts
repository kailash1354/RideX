// one socket for the whole app
import { io, Socket } from "socket.io-client"

let socket:Socket|null=null
export const getSocket=()=>{
    // connect only the first time
    if(!socket){
        socket=io(process.env.NEXT_PUBLIC_SOCKET_SERVER_URL)
    }
  // later calls reuse same connection
  return socket
}

// logout: cut the connection and forget it
// next getSocket() makes a fresh one for the next user
export const disconnectSocket=()=>{
    socket?.disconnect()
    socket=null
}
