import { createClient } from "@supabase/supabase-js"
import dotenv from "dotenv"

dotenv.config()

const url = process.env.SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

export const supabaseAdmin =
  url && serviceKey ? createClient(url, serviceKey, { auth: { persistSession: false } }) : null

export async function verifyAccessToken(token) {
  if (!supabaseAdmin) {
    throw new Error("Supabase is not configured on the server")
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token)
  if (error || !data.user) {
    return null
  }
  return data.user
}
