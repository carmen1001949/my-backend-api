import { v4 as uuidv4 } from "uuid"
import { createMessage, getRoomMembers, getUser, getUserRole } from "../db/messages.js"
import { isRoomMember } from "../db/rooms.js"
import {
  setRoomUser,
  removeRoomUser,
  listOnlineUsers,
} from "./registry.js"
import { onMessageForAiObserver, endConsultationAndGenerateEmr } from "../ai/observer.js"

function broadcastOnline(io, roomId) {
  io.to(roomId).emit("room:online", { online: listOnlineUsers(roomId) })
}

export function registerChatHandlers(io, socket) {
  socket.on("room:join", async ({ roomId }, ack) => {
    try {
      const userId = socket.data.userId
      const member = await isRoomMember(roomId, userId)
      if (!member) {
        ack?.({ ok: false, error: "Not a member of this room" })
        return
      }

      const user = await getUser(userId)
      if (!user) {
        ack?.({ ok: false, error: "User profile not found. Call /api/auth/sync first." })
        return
      }

      if (socket.data.roomId && socket.data.roomId !== roomId) {
        socket.leave(socket.data.roomId)
        removeRoomUser(socket.data.roomId, socket.id)
        broadcastOnline(io, socket.data.roomId)
      }

      socket.join(roomId)
      socket.data.roomId = roomId
      socket.data.userRole = user.role

      setRoomUser(roomId, socket.id, {
        userId: user.id,
        name: user.name,
        role: user.role,
      })

      const members = await getRoomMembers(roomId)
      const online = listOnlineUsers(roomId)

      broadcastOnline(io, roomId)

      ack?.({ ok: true, members, online })
    } catch (err) {
      console.error("[socket] room:join", err)
      ack?.({ ok: false, error: "Failed to join room" })
    }
  })

  socket.on("room:leave", ({ roomId }) => {
    if (!roomId) return
    socket.leave(roomId)
    removeRoomUser(roomId, socket.id)
    if (socket.data.roomId === roomId) {
      socket.data.roomId = null
    }
    broadcastOnline(io, roomId)
  })

  socket.on("message:send", async ({ roomId, type = "text", content }, ack) => {
    try {
      const senderId = socket.data.userId
      const trimmed = content?.trim()
      if (!trimmed) {
        ack?.({ ok: false, error: "Empty message" })
        return
      }

      const member = await isRoomMember(roomId, senderId)
      if (!member) {
        ack?.({ ok: false, error: "Not a member of this room" })
        return
      }

      if (type === "image" && !trimmed.startsWith("http")) {
        ack?.({ ok: false, error: "Invalid image URL" })
        return
      }

      const message = await createMessage({
        id: uuidv4(),
        roomId,
        senderId,
        type,
        content: trimmed,
      })

      io.to(roomId).emit("message:new", message)
      ack?.({ ok: true, message })

      const senderRole = socket.data.userRole ?? (await getUserRole(senderId))
      onMessageForAiObserver(io, { roomId, message, senderRole })
    } catch (err) {
      console.error("[socket] message:send", err)
      ack?.({ ok: false, error: "Failed to send message" })
    }
  })

  socket.on("consultation:end", async ({ roomId }, ack) => {
    try {
      const role = socket.data.userRole
      if (role !== "doctor" && role !== "manager") {
        ack?.({ ok: false, error: "Only doctor or manager can end consultation" })
        return
      }

      const report = await endConsultationAndGenerateEmr(io, roomId, socket.data.userId)
      ack?.({ ok: true, report })
    } catch (err) {
      console.error("[socket] consultation:end", err)
      ack?.({ ok: false, error: err.message ?? "Failed to generate EMR" })
    }
  })

  socket.on("typing:start", ({ roomId }) => {
    socket.to(roomId).emit("typing:start", { userId: socket.data.userId })
  })

  socket.on("typing:stop", ({ roomId }) => {
    socket.to(roomId).emit("typing:stop", { userId: socket.data.userId })
  })

  socket.on("disconnect", () => {
    const { roomId } = socket.data
    if (!roomId) return

    removeRoomUser(roomId, socket.id)
    broadcastOnline(io, roomId)
  })
}
