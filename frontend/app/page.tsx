"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { LogOut, MessageSquarePlus, Users } from "lucide-react"
import { AuthGuard } from "@/components/auth-guard"
import { useAuth } from "@/lib/auth-context"
import { createRoom, fetchMyRooms, fetchPublicRooms, joinRoom } from "@/lib/api"
import { ROLE_LABELS, type RoomSummary } from "@/lib/consultation-data"

function formatRelativeTime(iso?: string | null) {
  if (!iso) return ""
  const d = new Date(iso)
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  if (sameDay) {
    return d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
  }
  return d.toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" })
}

export default function HomePage() {
  return (
    <AuthGuard>
      <RoomListPage />
    </AuthGuard>
  )
}

function RoomListPage() {
  const { profile, signOut, getAccessToken } = useAuth()
  const [myRooms, setMyRooms] = useState<RoomSummary[]>([])
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState("")

  const loadRooms = useCallback(async () => {
    const token = await getAccessToken()
    if (!token) return
    const [mine, pub] = await Promise.all([fetchMyRooms(token), fetchPublicRooms(token)])
    setMyRooms(mine.rooms)
    setPublicRooms(pub.rooms.filter((r) => !mine.rooms.some((m) => m.id === r.id)))
  }, [getAccessToken])

  useEffect(() => {
    loadRooms()
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [loadRooms])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    const title = newTitle.trim()
    if (!title) return
    setCreating(true)
    try {
      const token = await getAccessToken()
      if (!token) return
      await createRoom(token, title)
      setNewTitle("")
      await loadRooms()
    } catch (err) {
      console.error(err)
    } finally {
      setCreating(false)
    }
  }

  async function handleJoin(roomId: string) {
    const token = await getAccessToken()
    if (!token) return
    await joinRoom(token, roomId)
    await loadRooms()
  }

  return (
    <div className="flex min-h-screen justify-center bg-muted/50">
      <main className="flex min-h-[100dvh] w-full max-w-md flex-col border-x border-border bg-background">
        <header className="flex items-center justify-between border-b border-border px-4 py-4">
          <div>
            <h1 className="text-base font-semibold">问诊房间</h1>
            <p className="text-xs text-muted-foreground">
              {profile?.name} · {profile ? ROLE_LABELS[profile.role] : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
            title="退出登录"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          <form onSubmit={handleCreate} className="mb-6 flex gap-2">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="新建问诊房间…"
              className="flex-1 rounded-xl border border-border bg-muted/30 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="submit"
              disabled={creating || !newTitle.trim()}
              className="flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50"
            >
              <MessageSquarePlus className="h-4 w-4" />
              创建
            </button>
          </form>

          {loading ? (
            <p className="text-center text-xs text-muted-foreground">加载房间…</p>
          ) : (
            <>
              <RoomSection title="我的房间" rooms={myRooms} />
              {publicRooms.length > 0 && (
                <RoomSection
                  title="可加入的公开房间"
                  rooms={publicRooms}
                  onJoin={handleJoin}
                  showJoin
                />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}

function RoomSection({
  title,
  rooms,
  onJoin,
  showJoin = false,
}: {
  title: string
  rooms: RoomSummary[]
  onJoin?: (roomId: string) => void
  showJoin?: boolean
}) {
  if (rooms.length === 0) {
    return (
      <section className="mb-6">
        <h2 className="mb-2 text-xs font-medium text-muted-foreground">{title}</h2>
        <p className="rounded-xl bg-muted/40 px-3 py-4 text-center text-xs text-muted-foreground">
          暂无房间
        </p>
      </section>
    )
  }

  return (
    <section className="mb-6">
      <h2 className="mb-2 text-xs font-medium text-muted-foreground">{title}</h2>
      <ul className="space-y-2">
        {rooms.map((room) => (
          <li key={room.id}>
            {showJoin ? (
              <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{room.title}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {formatRelativeTime(room.last_message_at ?? room.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onJoin?.(room.id)}
                  className="shrink-0 rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium"
                >
                  加入
                </button>
              </div>
            ) : (
              <Link
                href={`/rooms/${room.id}`}
                className="flex items-start gap-3 rounded-xl border border-border bg-background px-3 py-3 transition-colors hover:bg-muted/40"
              >
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Users className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{room.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {room.last_message ?? "暂无消息"}
                  </p>
                </div>
                <span className="shrink-0 text-[10px] text-muted-foreground">
                  {formatRelativeTime(room.last_message_at ?? room.created_at)}
                </span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
