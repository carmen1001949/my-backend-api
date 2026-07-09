import dotenv from "dotenv"

dotenv.config()

const PROVIDER = process.env.LLM_PROVIDER ?? "qwen"
const API_KEY = process.env.LLM_API_KEY ?? ""
const MODEL = process.env.LLM_MODEL ?? defaultModel(PROVIDER)
const BASE_URL = (process.env.LLM_BASE_URL ?? defaultBaseUrl(PROVIDER)).replace(/\/$/, "")

function defaultModel(provider) {
  if (provider === "openrouter") return "qwen/qwen-plus"
  if (provider === "openai") return "gpt-4o-mini"
  return "qwen-plus"
}

function defaultBaseUrl(provider) {
  if (provider === "openrouter") return "https://openrouter.ai/api/v1"
  if (provider === "openai") return "https://api.openai.com/v1"
  // 通义千问 DashScope（国际版可用 dashscope-intl.aliyuncs.com）
  return "https://dashscope.aliyuncs.com/compatible-mode/v1"
}

export function isLlmConfigured() {
  return Boolean(API_KEY)
}

/**
 * OpenAI-compatible chat completion (通义千问 / OpenRouter / OpenAI 均可)
 */
export async function chatCompletion({ messages, temperature = 0.3, jsonMode = false }) {
  if (!API_KEY) {
    throw new Error("LLM_API_KEY is not configured")
  }

  const body = {
    model: MODEL,
    messages,
    temperature,
  }

  if (jsonMode) {
    body.response_format = { type: "json_object" }
  }

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${API_KEY}`,
  }

  if (PROVIDER === "openrouter") {
    headers["HTTP-Referer"] = process.env.CLIENT_ORIGIN ?? "http://localhost:3000"
    headers["X-Title"] = "Consultation Chat AI"
  }

  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`LLM API error ${res.status}: ${errText}`)
  }

  const data = await res.json()
  const content = data.choices?.[0]?.message?.content
  if (!content) {
    throw new Error("LLM returned empty response")
  }
  return content
}

export function parseJsonResponse(text) {
  const trimmed = text.trim()
  try {
    return JSON.parse(trimmed)
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/)
    if (match) return JSON.parse(match[0])
    throw new Error("Failed to parse LLM JSON response")
  }
}
