import { pool } from "./pool.js"

export async function upsertUserFromAuth({ id, email, name, role = "patient", avatarUrl = null }) {
  const { rows } = await pool.query(
    `INSERT INTO users (id, auth_id, email, name, role, avatar_url)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (id) DO UPDATE SET
       email = EXCLUDED.email,
       name = COALESCE(EXCLUDED.name, users.name),
       role = COALESCE(EXCLUDED.role, users.role),
       avatar_url = COALESCE(EXCLUDED.avatar_url, users.avatar_url)
     RETURNING id, auth_id, email, name, role, avatar_url`,
    [id, id, email, name, role, avatarUrl]
  )
  return rows[0]
}

export async function getUserById(userId) {
  const { rows } = await pool.query(
    `SELECT id, auth_id, email, name, role, avatar_url FROM users WHERE id = $1`,
    [userId]
  )
  return rows[0] ?? null
}
