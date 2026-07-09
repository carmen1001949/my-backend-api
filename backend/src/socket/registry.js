/** roomId -> Map<socketId, { userId, name, role }> */
const onlineByRoom = new Map()

export function getRoomOnline(roomId) {
  if (!onlineByRoom.has(roomId)) {
    onlineByRoom.set(roomId, new Map())
  }
  return onlineByRoom.get(roomId)
}

export function setRoomUser(roomId, socketId, user) {
  getRoomOnline(roomId).set(socketId, user)
}

export function removeRoomUser(roomId, socketId) {
  const room = getRoomOnline(roomId)
  room.delete(socketId)
  if (room.size === 0) onlineByRoom.delete(roomId)
}

export function listOnlineUsers(roomId) {
  const room = getRoomOnline(roomId)
  return [...room.values()].map(({ userId, name, role }) => ({
    id: userId,
    name,
    role,
  }))
}

/** 向房间内医师/健管师私信推送（患者不可见） */
export function emitToStaff(io, roomId, event, payload) {
  const room = getRoomOnline(roomId)
  for (const [socketId, user] of room.entries()) {
    if (user.role === "doctor" || user.role === "manager") {
      io.to(socketId).emit(event, payload)
    }
  }
}

export function getStaffSocketCount(roomId) {
  const room = getRoomOnline(roomId)
  let count = 0
  for (const user of room.values()) {
    if (user.role === "doctor" || user.role === "manager") count++
  }
  return count
}
