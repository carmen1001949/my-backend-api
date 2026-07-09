"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { AuthGuard } from "@/components/auth-guard"
import { StatusBar } from "@/components/consultation/status-bar"
import { MessageBubble } from "@/components/consultation/message-bubble"
import { InputBar } from "@/components/consultation/input-bar"
import { AiInsightPanel } from "@/components/consultation/ai-insight-panel"
import { useAuth } from "@/lib/auth-context"
import { endConsultation, fetchAiReports, fetchMessages, fetchRoom } from "@/lib/api"
import type { AiPrivatePayload, AiReport, Message, OnlineUser } from "@/lib/consultation-data"
import { disconnectSocket, getSocket } from "@/lib/socket"
import { uploadChatImage } from "@/lib/storage"

export default function RoomPage() {
  return (
    <AuthGuard>
      <ChatRoom />
    </AuthGuard>
  )
}

function ChatRoom() {
  const params = useParams<{ roomId: string }>()
  const roomId = params.roomId
  const router = useRouter()
  const { profile, getAccessToken } = useAuth()

  const isStaff = profile?.role === "doctor" || profile?.role === "manager"

  const [messages, setMessages] = useState<Message[]>([])
  const [online, setOnline] = useState<OnlineUser[]>([])
  const [aiReports, setAiReports] = useState<AiReport[]>([])
  const [aiNotification, setAiNotification] = useState<{ title: string; body: string } | null>(
    null
  )
  const [connected, setConnected] = useState(false)
  const [loading, setLoading] = useState(true)
  const [roomTitle, setRoomTitle] = useState("问诊房间")
  const [uploading, setUploading] = useState(false)
  const [ending, setEnding] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, aiReports])

  useEffect(() => {
    let cancelled = false
    let socket: ReturnType<typeof getSocket> | null = null

    async function init() {
      const token = await getAccessToken()
      if (!token || cancelled) return

      try {
        const [{ messages: history }, { room }] = await Promise.all([
          fetchMessages(token, roomId),
          fetchRoom(token, roomId),
        ])
        if (!cancelled) {
          setMessages(history)
          setRoomTitle(room.title)
        }

        if (profile?.role === "doctor" || profile?.role === "manager") {
          const { reports } = await fetchAiReports(token, roomId)
          if (!cancelled) setAiReports(reports)
        }
      } catch (err) {
        console.error("Failed to load history:", err)
        if (!cancelled) router.replace("/")
        return
      } finally {
        if (!cancelled) setLoading(false)
      }

      socket = getSocket(token)
      socket.connect()

      socket.on("connect", () => {
        if (cancelled) return
        setConnected(true)
        socket!.emit(
          "room:join",
          { roomId },
          (res: { ok: boolean; online?: OnlineUser[]; error?: string }) => {
            if (res?.ok && res.online) setOnline(res.online)
            else if (res?.error) console.error("Join room failed:", res.error)
          }
        )
      })

      socket.on("disconnect", () => setConnected(false))

      socket.on("message:new", (message: Message) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === message.id)) return prev
          return [...prev, message]
        })
      })

      socket.on("room:online", (payload: { online: OnlineUser[] }) => {
        setOnline(payload.online ?? [])
      })

      socket.on("ai:private", (payload: AiPrivatePayload) => {
        setAiReports((prev) => {
          if (prev.some((r) => r.id === payload.report.id)) return prev
          return [payload.report, ...prev]
        })
        setAiNotification({
          title: payload.notification.title,
          body: payload.notification.body,
        })
      })
    }

    init()

    return () => {
      cancelled = true
      socket?.emit("room:leave", { roomId })
      socket?.off("connect")
      socket?.off("disconnect")
      socket?.off("message:new")
      socket?.off("room:online")
      socket?.off("ai:private")
      disconnectSocket()
    }
  }, [roomId, getAccessToken, router, profile?.role])

  const sendMessage = useCallback(
    (type: "text" | "image", content: string) => {
      getAccessToken().then((token) => {
        if (!token) return
        const socket = getSocket(token)
        if (!socket.connected) return

        socket.emit(
          "message:send",
          { roomId, type, content },
          (res: { ok: boolean; error?: string }) => {
            if (!res?.ok) console.error("Send failed:", res?.error)
          }
        )
      })
    },
    [roomId, getAccessToken]
  )

  const handleSendText = useCallback((text: string) => sendMessage("text", text), [sendMessage])

  const handleSendImage = useCallback(
    async (file: File) => {
      setUploading(true)
      try {
        const url = await uploadChatImage(roomId, file)
        sendMessage("image", url)
      } catch (err) {
        console.error("Image upload failed:", err)
      } finally {
        setUploading(false)
      }
    },
    [roomId, sendMessage]
  )

  const handleEndConsultation = useCallback(async () => {
    setEnding(true)
    try {
      const token = await getAccessToken()
      if (!token) return

      const socket = getSocket(token)
      if (socket.connected) {
        await new Promise<void>((resolve, reject) => {
          socket.emit("consultation:end", { roomId }, (res: { ok: boolean; error?: string }) => {
            if (res?.ok) resolve()
            else reject(new Error(res?.error ?? "Failed"))
          })
        })
      } else {
        await endConsultation(token, roomId)
      }

      const { reports } = await fetchAiReports(token, roomId)
      setAiReports(reports)
    } catch (err) {
      console.error("End consultation failed:", err)
    } finally {
      setEnding(false)
    }
  }, [roomId, getAccessToken])

  return (
    <div className="flex min-h-screen justify-center bg-muted/50">
      <main className="flex h-[100dvh] w-full max-w-md flex-col overflow-hidden border-x border-border bg-background">
        <StatusBar
          title={roomTitle}
          onlineCount={online.length}
          online={online}
          connected={connected}
          onBack={() => router.push("/")}
        />

        {isStaff && (
          <AiInsightPanel
            reports={aiReports}
            latestNotification={aiNotification}
            onDismissNotification={() => setAiNotification(null)}
            onEndConsultation={handleEndConsultation}
            ending={ending}
          />
        )}

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <div className="flex justify-center">
            <span className="rounded-full bg-secondary px-3 py-1 text-[11px] text-secondary-foreground">
              实时同步 · AI 旁听辅助诊疗
            </span>
          </div>

          {loading && (
            <p className="text-center text-xs text-muted-foreground">加载历史消息…</p>
          )}

          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} currentUserId={profile?.id} />
          ))}
          <div ref={bottomRef} />
        </div>

        <InputBar
          onSend={handleSendText}
          onSendImage={handleSendImage}
          disabled={!connected || uploading}
          uploading={uploading}
        />
      </main>
    </div>
  )
}
