"use client"

import { io, type Socket } from "socket.io-client"
import { WS_URL } from "./consultation-data"

let socket: Socket | null = null
let currentToken: string | null = null

export function getSocket(token: string): Socket {
  if (socket && currentToken !== token) {
    socket.disconnect()
    socket.removeAllListeners()
    socket = null
  }

  if (!socket) {
    currentToken = token
    socket = io(WS_URL, {
      autoConnect: false,
      transports: ["websocket", "polling"],
      auth: { token },
    })
  }

  return socket
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect()
    socket.removeAllListeners()
    socket = null
    currentToken = null
  }
}
