import pg from "pg"
import dotenv from "dotenv"

dotenv.config()

const { Pool } = pg

if (!process.env.DATABASE_URL) {
  console.warn("[db] DATABASE_URL is not set — database features will fail at runtime.")
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("supabase.co")
    ? { rejectUnauthorized: false }
    : undefined,
})
