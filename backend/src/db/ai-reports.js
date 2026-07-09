import { pool } from "./pool.js"

function toClientReport(row) {
  return {
    id: row.id,
    roomId: row.room_id,
    type: row.type,
    title: row.title,
    content: row.content,
    structured: row.structured_data,
    triggerReason: row.trigger_reason,
    createdAt: row.created_at,
  }
}

export async function createAiReport({
  id,
  roomId,
  type,
  title,
  content,
  structuredData,
  triggerReason,
}) {
  const { rows } = await pool.query(
    `INSERT INTO ai_reports (id, room_id, type, title, content, structured_data, trigger_reason)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [id, roomId, type, title, content, JSON.stringify(structuredData), triggerReason]
  )
  return toClientReport(rows[0])
}

export async function listRoomAiReports(roomId, limit = 20) {
  const { rows } = await pool.query(
    `SELECT * FROM ai_reports WHERE room_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [roomId, limit]
  )
  return rows.map(toClientReport)
}

export async function getLatestReportByType(roomId, type) {
  const { rows } = await pool.query(
    `SELECT * FROM ai_reports WHERE room_id = $1 AND type = $2 ORDER BY created_at DESC LIMIT 1`,
    [roomId, type]
  )
  return rows[0] ? toClientReport(rows[0]) : null
}
