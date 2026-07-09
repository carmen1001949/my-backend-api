import { verifyAccessToken } from "../lib/supabase.js"

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing authorization token" })
    return
  }

  const token = header.slice(7)
  const authUser = await verifyAccessToken(token)
  if (!authUser) {
    res.status(401).json({ error: "Invalid or expired token" })
    return
  }

  req.authUser = authUser
  req.accessToken = token
  next()
}

export async function socketAuth(socket, next) {
  const token = socket.handshake.auth?.token
  if (!token) {
    next(new Error("Authentication required"))
    return
  }

  const authUser = await verifyAccessToken(token)
  if (!authUser) {
    next(new Error("Invalid token"))
    return
  }

  socket.data.authUser = authUser
  socket.data.userId = authUser.id
  next()
}
