import { chatCompletion, isLlmConfigured, parseJsonResponse } from "../lib/llm.js"
import {
  SYMPTOM_DETECTION_SYSTEM,
  TCM_REPORT_SYSTEM,
  EMR_SYSTEM,
  buildConversationContext,
  formatTcmReportMarkdown,
  formatEmrMarkdown,
} from "./prompts.js"

export { isLlmConfigured }

export async function detectSymptomsComplete(messages) {
  const context = buildConversationContext(messages)
  if (!context.trim()) {
    return { symptoms_complete: false, confidence: 0, reason: "无对话内容" }
  }

  const raw = await chatCompletion({
    messages: [
      { role: "system", content: SYMPTOM_DETECTION_SYSTEM },
      {
        role: "user",
        content: `以下是问诊对话记录，请判断患者是否已描述完主要症状：\n\n${context}`,
      },
    ],
    temperature: 0.2,
    jsonMode: true,
  })

  return parseJsonResponse(raw)
}

export async function generateTcmReport(messages) {
  const context = buildConversationContext(messages)

  const raw = await chatCompletion({
    messages: [
      { role: "system", content: TCM_REPORT_SYSTEM },
      {
        role: "user",
        content: `请根据以下问诊对话，生成中医辨证参考报告：\n\n${context}`,
      },
    ],
    temperature: 0.4,
    jsonMode: true,
  })

  const data = parseJsonResponse(raw)
  return {
    structured: data,
    markdown: formatTcmReportMarkdown(data),
  }
}

export async function generateEmr(messages) {
  const context = buildConversationContext(messages)

  const raw = await chatCompletion({
    messages: [
      { role: "system", content: EMR_SYSTEM },
      {
        role: "user",
        content: `请根据以下完整问诊对话，生成电子病历摘要：\n\n${context}`,
      },
    ],
    temperature: 0.3,
    jsonMode: true,
  })

  const data = parseJsonResponse(raw)
  return {
    structured: data,
    markdown: formatEmrMarkdown(data),
  }
}
