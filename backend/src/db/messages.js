import { pool } from "./pool.js"

function formatTime(date) {
  const d = date instanceof Date ? date : new Date(date)
  const hh = String(d.getHours()).padStart(2, "0")
  const mm = String(d.getMinutes()).padStart(2, "0")
  return `${hh}:${mm}`
}

export function toClientMessage(row) {
  return {
    id: row.id,
    roomId: row.room_id,
    senderId: row.sender_id,
    senderName: row.sender_name ?? row.sender_id,
    type: row.type,
    content: row.content,
    time: formatTime(row.created_at),
    createdAt: row.created_at,
  }
}

export async function getRoomMessages(roomId, limit = 100) {
  const { rows } = await pool.query(
    `SELECT m.id, m.room_id, m.sender_id, m.type, m.content, m.created_at,
            u.name AS sender_name
     FROM messages m
     JOIN users u ON u.id = m.sender_id
     WHERE m.room_id = $1
     ORDER BY m.created_at ASC
     LIMIT $2`,
    [roomId, limit]
  )
  return rows.map(toClientMessage)
}

export async function createMessage({ id, roomId, senderId, type = "text", content }) {
  const { rows } = await pool.query(
    `INSERT INTO messages (id, room_id, sender_id, type, content)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, room_id, sender_id, type, content, created_at`,
    [id, roomId, senderId, type, content]
  )
  const user = await getUser(senderId)
  return toClientMessage({ ...rows[0], sender_name: user?.name })
}

export async function getUser(userId) {
  const { rows } = await pool.query(
    `SELECT id, name, role, avatar_url FROM users WHERE id = $1`,
    [userId]
  )
  return rows[0] ?? null
}

export async function getRoomMembers(roomId) {
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.role, u.avatar_url
     FROM room_members rm
     JOIN users u ON u.id = rm.user_id
     WHERE rm.room_id = $1`,
    [roomId]
  )
  return rows
}

/** 供 AI 旁听使用的对话上下文（含角色） */
export async function getRoomMessagesForAi(roomId, limit = 80) {
  const { rows } = await pool.query(
    `SELECT m.id, m.room_id, m.sender_id, m.type, m.content, m.created_at,
            u.name AS sender_name, u.role
     FROM messages m
     JOIN users u ON u.id = m.sender_id
     WHERE m.room_id = $1 AND m.sender_id != 'ai-observer'
     ORDER BY m.created_at ASC
     LIMIT $2`,
    [roomId, limit]
  )
  return rows
}

export async function getUserRole(userId) {
  const user = await getUser(userId)
  return user?.role ?? null
}
