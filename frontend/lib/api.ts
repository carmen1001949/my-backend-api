import { API_URL, type RoomSummary, type UserProfile } from "./consultation-data"

async function authFetch(path: string, token: string, init?: RequestInit) {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? `Request failed: ${res.status}`)
  }
  return res.json()
}

export async function syncProfile(token: string, data: { name?: string; role?: string }) {
  return authFetch("/api/auth/sync", token, {
    method: "POST",
    body: JSON.stringify(data),
  }) as Promise<{ user: UserProfile }>
}

export async function fetchMe(token: string) {
  return authFetch("/api/me", token) as Promise<{ user: UserProfile }>
}

export async function fetchMyRooms(token: string) {
  return authFetch("/api/rooms", token) as Promise<{ rooms: RoomSummary[] }>
}

export async function fetchPublicRooms(token: string) {
  return authFetch("/api/rooms/public", token) as Promise<{ rooms: RoomSummary[] }>
}

export async function createRoom(token: string, title: string) {
  return authFetch("/api/rooms", token, {
    method: "POST",
    body: JSON.stringify({ title }),
  }) as Promise<{ room: RoomSummary }>
}

export async function joinRoom(token: string, roomId: string) {
  return authFetch(`/api/rooms/${roomId}/join`, token, { method: "POST" })
}

export async function fetchRoom(token: string, roomId: string) {
  return authFetch(`/api/rooms/${roomId}`, token) as Promise<{ room: RoomSummary }>
}

export async function fetchMessages(token: string, roomId: string) {
  return authFetch(`/api/rooms/${roomId}/messages`, token) as Promise<{
    messages: import("./consultation-data").Message[]
  }>
}

export async function fetchAiReports(token: string, roomId: string) {
  return authFetch(`/api/rooms/${roomId}/ai-reports`, token) as Promise<{
    reports: import("./consultation-data").AiReport[]
  }>
}

export async function endConsultation(token: string, roomId: string) {
  return authFetch(`/api/rooms/${roomId}/consultation/end`, token, {
    method: "POST",
  }) as Promise<{ ok: boolean; report: import("./consultation-data").AiReport }>
}
