import { v4 as uuidv4 } from "uuid"
import { isLlmConfigured, detectSymptomsComplete, generateTcmReport, generateEmr } from "./analyzer.js"
import { getRoomMessagesForAi } from "../db/messages.js"
import { getRoomAiState, upsertRoomAiState } from "../db/ai-state.js"
import { createAiReport } from "../db/ai-reports.js"
import { emitToStaff } from "../socket/registry.js"

/** roomId -> debounce timer */
const analyzeTimers = new Map()

const DEBOUNCE_MS = Number(process.env.AI_DEBOUNCE_MS) || 4000
const SYMPTOM_CONFIDENCE_THRESHOLD = Number(process.env.AI_SYMPTOM_CONFIDENCE) || 0.65

function scheduleAnalysis(io, roomId, messageId, senderRole) {
  if (!isLlmConfigured()) return
  if (senderRole !== "patient") return

  const existing = analyzeTimers.get(roomId)
  if (existing) clearTimeout(existing)

  analyzeTimers.set(
    roomId,
    setTimeout(() => {
      analyzeTimers.delete(roomId)
      runSymptomPipeline(io, roomId, messageId).catch((err) => {
        console.error("[ai-observer] symptom pipeline failed:", err.message)
      })
    }, DEBOUNCE_MS)
  )
}

async function runSymptomPipeline(io, roomId, triggerMessageId) {
  const state = await getRoomAiState(roomId)
  if (state?.consultation_status === "ended") return
  if (state?.tcm_report_generated) return

  const messages = await getRoomMessagesForAi(roomId)
  const detection = await detectSymptomsComplete(messages)

  await upsertRoomAiState(roomId, {
    symptoms_complete: detection.symptoms_complete,
    last_analyzed_message_id: triggerMessageId,
    last_patient_message_at: new Date(),
  })

  if (!detection.symptoms_complete) return
  if ((detection.confidence ?? 0) < SYMPTOM_CONFIDENCE_THRESHOLD) return

  const { structured, markdown } = await generateTcmReport(messages)

  const report = await createAiReport({
    id: uuidv4(),
    roomId,
    type: "tcm_reference",
    title: "中医辨证参考报告",
    content: markdown,
    structuredData: structured,
    triggerReason: detection.reason ?? "患者症状描述完整",
  })

  await upsertRoomAiState(roomId, {
    symptoms_complete: true,
    tcm_report_generated: true,
  })

  emitToStaff(io, roomId, "ai:private", {
    report,
    notification: {
      title: "AI 辨证参考已生成",
      body: detection.patient_summary ?? "患者症状描述已完整，请查看辨证参考报告",
      type: "tcm_reference",
    },
  })

  console.log(`[ai-observer] TCM report generated for room ${roomId}`)
}

export async function endConsultationAndGenerateEmr(io, roomId, triggeredBy) {
  if (!isLlmConfigured()) {
    throw new Error("LLM is not configured")
  }

  const messages = await getRoomMessagesForAi(roomId)
  if (messages.length === 0) {
    throw new Error("No conversation to summarize")
  }

  const { structured, markdown } = await generateEmr(messages)

  const report = await createAiReport({
    id: uuidv4(),
    roomId,
    type: "emr",
    title: "电子病历摘要",
    content: markdown,
    structuredData: structured,
    triggerReason: `问诊结束 · 触发者 ${triggeredBy}`,
  })

  await upsertRoomAiState(roomId, {
    consultation_status: "ended",
  })

  emitToStaff(io, roomId, "ai:private", {
    report,
    notification: {
      title: "电子病历已生成",
      body: "问诊已结束，AI 已自动生成电子病历摘要",
      type: "emr",
    },
  })

  console.log(`[ai-observer] EMR generated for room ${roomId}`)
  return report
}

/** 每条新消息触发（仅旁听，不广播） */
export function onMessageForAiObserver(io, { roomId, message, senderRole }) {
  if (!isLlmConfigured()) return
  if (message.type !== "text") return
  scheduleAnalysis(io, roomId, message.id, senderRole)
}

export function initAiObserver(io) {
  if (isLlmConfigured()) {
    console.log("[ai-observer] LLM enabled — listening as hidden member")
  } else {
    console.warn("[ai-observer] LLM_API_KEY not set — AI features disabled")
  }
  return io
}
