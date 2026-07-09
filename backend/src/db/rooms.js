import { pool } from "./pool.js"

export async function listUserRooms(userId) {
  const { rows } = await pool.query(
    `SELECT r.id, r.title, r.created_at,
            (SELECT content FROM messages m WHERE m.room_id = r.id ORDER BY created_at DESC LIMIT 1) AS last_message,
            (SELECT created_at FROM messages m WHERE m.room_id = r.id ORDER BY created_at DESC LIMIT 1) AS last_message_at
     FROM rooms r
     JOIN room_members rm ON rm.room_id = r.id
     WHERE rm.user_id = $1
     ORDER BY COALESCE(
       (SELECT created_at FROM messages m WHERE m.room_id = r.id ORDER BY created_at DESC LIMIT 1),
       r.created_at
     ) DESC`,
    [userId]
  )
  return rows
}

export async function createRoom({ id, title, createdBy }) {
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    await client.query(`INSERT INTO rooms (id, title, created_by) VALUES ($1, $2, $3)`, [
      id,
      title,
      createdBy,
    ])
    await client.query(`INSERT INTO room_members (room_id, user_id) VALUES ($1, $2)`, [id, createdBy])
    await client.query("COMMIT")
    return { id, title, created_by: createdBy }
  } catch (err) {
    await client.query("ROLLBACK")
    throw err
  } finally {
    client.release()
  }
}

export async function joinRoom(roomId, userId) {
  await pool.query(
    `INSERT INTO room_members (room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [roomId, userId]
  )
}

export async function isRoomMember(roomId, userId) {
  const { rows } = await pool.query(
    `SELECT 1 FROM room_members WHERE room_id = $1 AND user_id = $2`,
    [roomId, userId]
  )
  return rows.length > 0
}

export async function getRoom(roomId) {
  const { rows } = await pool.query(`SELECT id, title, created_by, created_at FROM rooms WHERE id = $1`, [
    roomId,
  ])
  return rows[0] ?? null
}

export async function listPublicRooms() {
  const { rows } = await pool.query(
    `SELECT id, title, created_at FROM rooms ORDER BY created_at DESC LIMIT 50`
  )
  return rows
}
