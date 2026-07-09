"use client"

import { useRef, useState } from "react"
import { ImagePlus, Send } from "lucide-react"

type Props = {
  onSend: (text: string) => void
  onSendImage?: (file: File) => void
  disabled?: boolean
  uploading?: boolean
}

export function InputBar({ onSend, onSendImage, disabled = false, uploading = false }: Props) {
  const [text, setText] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || disabled) return
    onSend(trimmed)
    setText("")
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file && onSendImage) {
      onSendImage(file)
    }
    e.target.value = ""
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-end gap-2 border-t border-border bg-background px-4 py-3"
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={handleFileChange}
      />
      <button
        type="button"
        disabled={disabled || uploading || !onSendImage}
        onClick={() => fileRef.current?.click()}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted disabled:opacity-40"
        title="发送图片"
      >
        <ImagePlus className="h-5 w-5" />
      </button>
      <textarea
        rows={1}
        value={text}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault()
            handleSubmit(e)
          }
        }}
        placeholder={
          uploading ? "图片上传中…" : disabled ? "连接中，请稍候…" : "输入消息，Enter 发送"
        }
        className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-border bg-muted/30 px-3 py-2 text-sm outline-none ring-primary focus:ring-2 disabled:opacity-50"
      />
      <button
        type="submit"
        disabled={disabled || uploading || !text.trim()}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
      >
        <Send className="h-4 w-4" />
      </button>
    </form>
  )
}
