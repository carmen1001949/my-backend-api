import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import dotenv from "dotenv"
import { pool } from "./pool.js"

dotenv.config()

const __dirname = path.dirname(fileURLToPath(import.meta.url))

async function migrate() {
  const schemaPath = path.join(__dirname, "schema.sql")
  const sql = fs.readFileSync(schemaPath, "utf8")

  console.log("[migrate] Applying schema...")
  await pool.query(sql)
  console.log("[migrate] Done.")
  await pool.end()
}

migrate().catch((err) => {
  console.error("[migrate] Failed:", err.message)
  process.exit(1)
})
