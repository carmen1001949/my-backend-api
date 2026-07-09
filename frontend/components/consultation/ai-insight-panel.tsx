"use client"

import { useState } from "react"
import { Bot, ChevronDown, ChevronUp, FileText, Sparkles, X } from "lucide-react"
import { cn } from "@/lib/utils"
import type { AiReport } from "@/lib/consultation-data"

type Props = {
  reports: AiReport[]
  latestNotification?: { title: string; body: string } | null
  onDismissNotification?: () => void
  onEndConsultation?: () => void
  ending?: boolean
}

function ReportCard({ report }: { report: AiReport }) {
  const [expanded, setExpanded] = useState(report.type === "tcm_reference")

  return (
    <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 dark:border-amber-900/40 dark:bg-amber-950/30">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
      >
        {report.type === "emr" ? (
          <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
        ) : (
          <Sparkles className="h-4 w-4 shrink-0 text-amber-600" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium">{report.title}</p>
          <p className="text-[10px] text-muted-foreground">
            {new Date(report.createdAt).toLocaleString("zh-CN")}
          </p>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
      </button>
      {expanded && (
        <div className="border-t border-amber-200/60 px-3 py-2 dark:border-amber-900/30">
          <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-foreground">
            {report.content}
          </pre>
        </div>
      )}
    </div>
  )
}

export function AiInsightPanel({
  reports,
  latestNotification,
  onDismissNotification,
  onEndConsultation,
  ending = false,
}: Props) {
  const [collapsed, setCollapsed] = useState(false)

  if (reports.length === 0 && !latestNotification) return null

  return (
    <div className="border-b border-border bg-gradient-to-b from-amber-50/50 to-background px-3 py-2">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-200">
          <Bot className="h-3.5 w-3.5" />
          AI 旁听助手
          <span className="rounded bg-amber-200/60 px-1.5 py-0.5 text-[10px] font-normal text-amber-900">
            仅医师/健管师可见
          </span>
        </div>
        <div className="flex items-center gap-1">
          {onEndConsultation && (
            <button
              type="button"
              onClick={onEndConsultation}
              disabled={ending}
              className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] text-white disabled:opacity-50"
            >
              {ending ? "生成中…" : "结束问诊 · 生成病历"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="rounded p-1 text-muted-foreground hover:bg-muted"
          >
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-2">
          {latestNotification && (
            <div className="relative rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 pr-8">
              <p className="text-xs font-medium text-primary">{latestNotification.title}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{latestNotification.body}</p>
              {onDismissNotification && (
                <button
                  type="button"
                  onClick={onDismissNotification}
                  className="absolute right-2 top-2 rounded p-0.5 text-muted-foreground hover:bg-muted"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
          {reports.map((r) => (
            <ReportCard key={r.id} report={r} />
          ))}
        </div>
      )}
    </div>
  )
}
