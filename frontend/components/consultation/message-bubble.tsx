"use client"

import { cn } from "@/lib/utils"
import type { Message } from "@/lib/consultation-data"

type Props = {
  message: Message
  currentUserId?: string
}

export function MessageBubble({ message, currentUserId }: Props) {
  const isMe = message.senderId === currentUserId
  const label = message.senderName ?? message.senderId.slice(0, 6)

  if (message.type === "system") {
    return (
      <div className="flex justify-center">
        <span className="rounded-full bg-secondary px-3 py-1 text-[11px] text-secondary-foreground">
          {message.content}
        </span>
      </div>
    )
  }

  return (
    <div className={cn("flex gap-2", isMe ? "flex-row-reverse" : "flex-row")}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-500 text-xs font-medium text-white">
        {label.slice(0, 1)}
      </div>
      <div className={cn("max-w-[75%] space-y-1", isMe ? "items-end" : "items-start")}>
        {!isMe && <p className="text-[11px] text-muted-foreground">{label}</p>}
        <div
          className={cn(
            "overflow-hidden rounded-2xl text-sm leading-relaxed",
            message.type === "text" && "px-3 py-2",
            isMe
              ? "rounded-tr-sm bg-primary text-primary-foreground"
              : "rounded-tl-sm bg-muted text-foreground"
          )}
        >
          {message.type === "image" ? (
            <a href={message.content} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={message.content}
                alt="聊天图片"
                className="max-h-64 max-w-full object-cover"
              />
            </a>
          ) : (
            <span className="block px-3 py-2">{message.content}</span>
          )}
        </div>
        <p className={cn("text-[10px] text-muted-foreground", isMe && "text-right")}>{message.time}</p>
      </div>
    </div>
  )
}
