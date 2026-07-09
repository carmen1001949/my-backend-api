export type MessageType = "text" | "image" | "system"

export type Message = {
  id: string
  roomId?: string
  senderId: string
  senderName?: string
  type: MessageType
  content: string
  time: string
}

export type OnlineUser = {
  id: string
  name: string
  role: "patient" | "manager" | "doctor"
}

export type UserProfile = {
  id: string
  email?: string
  name: string
  role: "patient" | "manager" | "doctor"
  avatar_url?: string | null
}

export type RoomSummary = {
  id: string
  title: string
  created_at: string
  last_message?: string | null
  last_message_at?: string | null
}

export type AiReportType = "tcm_reference" | "emr"

export type AiReport = {
  id: string
  roomId: string
  type: AiReportType
  title: string
  content: string
  structured?: Record<string, unknown> | null
  triggerReason?: string | null
  createdAt: string
}

export type AiPrivatePayload = {
  report: AiReport
  notification: {
    title: string
    body: string
    type: AiReportType
  }
}

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001"
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "http://localhost:3001"

export const ROLE_LABELS: Record<UserProfile["role"], string> = {
  patient: "患者",
  manager: "健管师",
  doctor: "医师",
}
