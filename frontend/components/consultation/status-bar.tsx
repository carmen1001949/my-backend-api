"use client"

import Link from "next/link"
import { ChevronLeft, MoreHorizontal, Users } from "lucide-react"
import type { OnlineUser } from "@/lib/consultation-data"

type Props = {
  title?: string
  onlineCount?: number
  online?: OnlineUser[]
  connected?: boolean
  onBack?: () => void
}

export function StatusBar({
  title = "问诊房间",
  onlineCount = 0,
  online = [],
  connected = false,
  onBack,
}: Props) {
  return (
    <header className="flex items-center gap-3 border-b border-border bg-background px-4 py-3">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      ) : (
        <Link href="/" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <ChevronLeft className="h-5 w-5" />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-sm font-semibold">{title}</h1>
        <p className="truncate text-[11px] text-muted-foreground">
          {connected ? `${onlineCount} 人在线` : "连接中…"}
          {online.length > 0 && ` · ${online.map((u) => u.name).join("、")}`}
        </p>
      </div>
      <Users className="h-4 w-4 text-muted-foreground" />
      <button type="button" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
        <MoreHorizontal className="h-5 w-5" />
      </button>
    </header>
  )
}
