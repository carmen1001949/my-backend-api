import { pool } from "./pool.js"

export async function getRoomAiState(roomId) {
  const { rows } = await pool.query(`SELECT * FROM room_ai_state WHERE room_id = $1`, [roomId])
  return rows[0] ?? null
}

export async function upsertRoomAiState(roomId, patch) {
  const current = await getRoomAiState(roomId)
  const fields = {
    symptoms_complete: patch.symptoms_complete ?? current?.symptoms_complete ?? false,
    tcm_report_generated: patch.tcm_report_generated ?? current?.tcm_report_generated ?? false,
    consultation_status: patch.consultation_status ?? current?.consultation_status ?? "active",
    last_analyzed_message_id: patch.last_analyzed_message_id ?? current?.last_analyzed_message_id ?? null,
    last_patient_message_at: patch.last_patient_message_at ?? current?.last_patient_message_at ?? null,
  }

  const { rows } = await pool.query(
    `INSERT INTO room_ai_state (room_id, symptoms_complete, tcm_report_generated, consultation_status,
                                last_analyzed_message_id, last_patient_message_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW())
     ON CONFLICT (room_id) DO UPDATE SET
       symptoms_complete = EXCLUDED.symptoms_complete,
       tcm_report_generated = EXCLUDED.tcm_report_generated,
       consultation_status = EXCLUDED.consultation_status,
       last_analyzed_message_id = EXCLUDED.last_analyzed_message_id,
       last_patient_message_at = EXCLUDED.last_patient_message_at,
       updated_at = NOW()
     RETURNING *`,
    [
      roomId,
      fields.symptoms_complete,
      fields.tcm_report_generated,
      fields.consultation_status,
      fields.last_analyzed_message_id,
      fields.last_patient_message_at,
    ]
  )
  return rows[0]
}

export async function resetTcmReportFlag(roomId) {
  await pool.query(
    `UPDATE room_ai_state SET tcm_report_generated = false, symptoms_complete = false, updated_at = NOW()
     WHERE room_id = $1`,
    [roomId]
  )
}
