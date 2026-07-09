import { CHAT_IMAGES_BUCKET, supabase } from "./supabase"

export async function uploadChatImage(roomId: string, file: File) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg"
  const path = `${roomId}/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage.from(CHAT_IMAGES_BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type,
  })

  if (error) throw error

  const { data } = supabase.storage.from(CHAT_IMAGES_BUCKET).getPublicUrl(path)
  return data.publicUrl
}
