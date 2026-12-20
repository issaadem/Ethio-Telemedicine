"use client"
import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, Info, MessageSquare, X } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/AuthProvider"
import { useLang } from "@/lib/useLang"
import { formatSlot } from "@/lib/ethioDate"

type Severity = "info" | "warning" | "message"

interface UserAlert {
  id: string
  severity: Severity
  title: string
  body: string
  created_at: string
}

const DISMISSED_KEY = "ethio-dismissed-alerts"

function loadLocalDismissed(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? new Set(parsed.filter((x): x is string => typeof x === "string")) : new Set()
  } catch {
    return new Set()
  }
}

function saveLocalDismissed(ids: Set<string>) {
  try {
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(Array.from(ids)))
  } catch {
    return
  }
}

export default function AlertInboxBanner() {
  const { role, userId } = useAuth()
  const { lang, t } = useLang()
  const [alerts, setAlerts] = useState<UserAlert[]>([])
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => loadLocalDismissed())

  const loadAlerts = useCallback(async () => {
    if (!userId || (role !== "doctor" && role !== "patient")) return
    const [alertsRes, readsRes] = await Promise.all([
      supabase.from("admin_alerts").select("id, severity, title, body, created_at").order("created_at", { ascending: false }).limit(10),
      supabase.from("admin_alert_reads").select("alert_id").eq("user_id", userId),
    ])

    if (alertsRes.error) return
    const readIds = new Set(
      ((readsRes.data as { alert_id: string }[] | null) ?? []).map((r) => r.alert_id)
    )
    const local = loadLocalDismissed()
    readIds.forEach((id) => local.add(id))
    setDismissedIds(local)
    setAlerts((alertsRes.data as UserAlert[] | null) ?? [])
  }, [role, userId])

  useEffect(() => {
    if (!userId || (role !== "doctor" && role !== "patient")) return
    const timer = window.setTimeout(() => {
      void loadAlerts()
    }, 0)

    const channel = supabase
      .channel(`user-alerts-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "admin_alerts" }, () => {
        void loadAlerts()
      })
      .subscribe()

    return () => {
      window.clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [role, userId, loadAlerts])

  if (role !== "doctor" && role !== "patient") return null

  const unread = alerts.filter((a) => !dismissedIds.has(a.id))
  if (unread.length === 0) return null

  async function dismiss(alertId: string) {
    const next = new Set(dismissedIds)
    next.add(alertId)
    setDismissedIds(next)
    saveLocalDismissed(next)
    if (userId) {
      await supabase.from("admin_alert_reads").insert({ alert_id: alertId, user_id: userId })
    }
  }

  return (
    <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 space-y-2">
      {unread.map((alert) => {
        const isWarn = alert.severity === "warning"
        const isMsg = alert.severity === "message"
        const Icon = isWarn ? AlertTriangle : isMsg ? MessageSquare : Info
        const boxClass = isWarn
          ? "border-danger/40 bg-danger-soft text-danger"
          : isMsg
            ? "border-accent/40 bg-peach text-ink"
            : "border-primary/30 bg-tile text-ink"
        return (
          <div
            key={alert.id}
            role={isWarn ? "alert" : "status"}
            className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-sm ${boxClass}`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <Icon className="h-5 w-5 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-bold">
                  {alert.title}{" "}
                  <span className="font-normal text-xs opacity-70">· {formatSlot(alert.created_at, lang)}</span>
                </p>
                <p className="text-xs sm:text-sm opacity-90 whitespace-pre-wrap mt-0.5">{alert.body}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void dismiss(alert.id)}
              aria-label={t("Dismiss alert", "ዝጋ")}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full hover:bg-black/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
