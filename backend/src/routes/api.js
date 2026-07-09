import express from "express"
import { v4 as uuidv4 } from "uuid"
import { getRoomMessages, getRoomMembers } from "../db/messages.js"
import {
  createRoom,
  getRoom,
  isRoomMember,
  joinRoom,
  listPublicRooms,
  listUserRooms,
} from "../db/rooms.js"
import { upsertUserFromAuth, getUserById } from "../db/users.js"
import { requireAuth } from "../middleware/auth.js"
import { listRoomAiReports } from "../db/ai-reports.js"
import { endConsultationAndGenerateEmr } from "../ai/observer.js"
import { isLlmConfigured } from "../ai/analyzer.js"

const router = express.Router()

router.get("/health", (_req, res) => {
  res.json({ ok: true })
})

router.post("/auth/sync", requireAuth, async (req, res) => {
  try {
    const { name, role } = req.body
    const meta = req.authUser.user_metadata ?? {}
    const profile = await upsertUserFromAuth({
      id: req.authUser.id,
      email: req.authUser.email ?? "",
      name: name ?? meta.name ?? req.authUser.email?.split("@")[0] ?? "用户",
      role: role ?? meta.role ?? "patient",
      avatarUrl: meta.avatar_url ?? null,
    })
    res.json({ user: profile })
  } catch (err) {
    console.error("[api] POST auth/sync", err)
    res.status(500).json({ error: "Failed to sync profile" })
  }
})

router.get("/me", requireAuth, async (req, res) => {
  try {
    let user = await getUserById(req.authUser.id)
    if (!user) {
      user = await upsertUserFromAuth({
        id: req.authUser.id,
        email: req.authUser.email ?? "",
        name: req.authUser.email?.split("@")[0] ?? "用户",
      })
    }
    res.json({ user })
  } catch (err) {
    console.error("[api] GET me", err)
    res.status(500).json({ error: "Failed to load profile" })
  }
})

router.get("/rooms", requireAuth, async (req, res) => {
  try {
    const rooms = await listUserRooms(req.authUser.id)
    res.json({ rooms })
  } catch (err) {
    console.error("[api] GET rooms", err)
    res.status(500).json({ error: "Failed to load rooms" })
  }
})

router.get("/rooms/public", requireAuth, async (_req, res) => {
  try {
    const rooms = await listPublicRooms()
    res.json({ rooms })
  } catch (err) {
    console.error("[api] GET public rooms", err)
    res.status(500).json({ error: "Failed to load public rooms" })
  }
})

router.post("/rooms", requireAuth, async (req, res) => {
  try {
    const title = req.body.title?.trim()
    if (!title) {
      res.status(400).json({ error: "Title is required" })
      return
    }
    const room = await createRoom({
      id: uuidv4(),
      title,
      createdBy: req.authUser.id,
    })
    res.status(201).json({ room })
  } catch (err) {
    console.error("[api] POST rooms", err)
    res.status(500).json({ error: "Failed to create room" })
  }
})

router.post("/rooms/:roomId/join", requireAuth, async (req, res) => {
  try {
    const room = await getRoom(req.params.roomId)
    if (!room) {
      res.status(404).json({ error: "Room not found" })
      return
    }
    await joinRoom(req.params.roomId, req.authUser.id)
    res.json({ ok: true, room })
  } catch (err) {
    console.error("[api] POST join room", err)
    res.status(500).json({ error: "Failed to join room" })
  }
})

router.get("/rooms/:roomId", requireAuth, async (req, res) => {
  try {
    const room = await getRoom(req.params.roomId)
    if (!room) {
      res.status(404).json({ error: "Room not found" })
      return
    }
    res.json({ room })
  } catch (err) {
    console.error("[api] GET room", err)
    res.status(500).json({ error: "Failed to load room" })
  }
})

router.get("/rooms/:roomId/messages", requireAuth, async (req, res) => {
  try {
    const member = await isRoomMember(req.params.roomId, req.authUser.id)
    if (!member) {
      res.status(403).json({ error: "Not a member of this room" })
      return
    }
    const limit = Math.min(Number(req.query.limit) || 100, 500)
    const messages = await getRoomMessages(req.params.roomId, limit)
    res.json({ messages })
  } catch (err) {
    console.error("[api] GET messages", err)
    res.status(500).json({ error: "Failed to load messages" })
  }
})

router.get("/ai/status", (_req, res) => {
  res.json({ enabled: isLlmConfigured() })
})

router.get("/rooms/:roomId/ai-reports", requireAuth, async (req, res) => {
  try {
    const user = await getUserById(req.authUser.id)
    if (!user || (user.role !== "doctor" && user.role !== "manager")) {
      res.status(403).json({ error: "Only doctor or manager can view AI reports" })
      return
    }
    const member = await isRoomMember(req.params.roomId, req.authUser.id)
    if (!member) {
      res.status(403).json({ error: "Not a member of this room" })
      return
    }
    const reports = await listRoomAiReports(req.params.roomId)
    res.json({ reports })
  } catch (err) {
    console.error("[api] GET ai-reports", err)
    res.status(500).json({ error: "Failed to load AI reports" })
  }
})

router.post("/rooms/:roomId/consultation/end", requireAuth, async (req, res) => {
  try {
    const user = await getUserById(req.authUser.id)
    if (!user || (user.role !== "doctor" && user.role !== "manager")) {
      res.status(403).json({ error: "Only doctor or manager can end consultation" })
      return
    }
    const io = req.app.get("io")
    const report = await endConsultationAndGenerateEmr(io, req.params.roomId, req.authUser.id)
    res.json({ ok: true, report })
  } catch (err) {
    console.error("[api] POST consultation/end", err)
    res.status(500).json({ error: err.message ?? "Failed to generate EMR" })
  }
})

router.get("/rooms/:roomId/members", requireAuth, async (req, res) => {
  try {
    const member = await isRoomMember(req.params.roomId, req.authUser.id)
    if (!member) {
      res.status(403).json({ error: "Not a member of this room" })
      return
    }
    const members = await getRoomMembers(req.params.roomId)
    res.json({ members })
  } catch (err) {
    console.error("[api] GET members", err)
    res.status(500).json({ error: "Failed to load members" })
  }
})

export default router
