"use client"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  Bell,
  Check,
  Copy,
  Info,
  Loader2,
  MessageSquare,
  Search,
  Send,
  Stethoscope,
  Trash2,
  Users,
} from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useRequireRole } from "@/lib/useRequireRole"
import { useLang } from "@/lib/useLang"
import LoadingSpinner from "@/components/LoadingSpinner"
import { ADMIN_ALERTS_MIGRATION_SQL } from "@/lib/adminAlertsSql"
import { doctorLabel } from "@/lib/doctorName"
import { formatSlot } from "@/lib/ethioDate"
import { specialtyLabel } from "@/lib/specialties"

type Audience = "all_doctors" | "one_doctor" | "all_patients" | "one_patient"
type Severity = "info" | "warning" | "message"

interface ProfileItem {
  id: string
  full_name: string
  phone: string | null
  role: string
  specialty?: string
}

interface AlertRow {
  id: string
  sender_id: string | null
  audience: Audience
  recipient_id: string | null
  severity: Severity
  title: string
  body: string
  created_at: string
}

interface ReadRow {
  alert_id: string
  user_id: string
}

const SEVERITY_STYLES: Record<Severity, string> = {
  info: "bg-tile text-primary",
  warning: "bg-danger-soft text-danger",
  message: "bg-peach text-accent-dark",
}

const BORDER_STYLES: Record<Severity, string> = {
  info: "border-l-primary",
  warning: "border-l-danger",
  message: "border-l-accent",
}

export default function AdminAlertsPage() {
  const allowed = useRequireRole(["admin"])
  const { lang, t } = useLang()
  const [doctors, setDoctors] = useState<ProfileItem[]>([])
  const [patients, setPatients] = useState<ProfileItem[]>([])
  const [alerts, setAlerts] = useState<AlertRow[]>([])
  const [readCounts, setReadCounts] = useState<Map<string, number>>(new Map())
  const [loading, setLoading] = useState(true)
  const [tableMissing, setTableMissing] = useState(false)
  const [copiedSql, setCopiedSql] = useState(false)

  const [audience, setAudience] = useState<Audience>("all_doctors")
  const [recipientId, setRecipientId] = useState("")
  const [severity, setSeverity] = useState<Severity>("info")
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState("")
  const [sentNotice, setSentNotice] = useState("")

  const [historyFilter, setHistoryFilter] = useState<"all" | Audience>("all")
  const [severityFilter, setSeverityFilter] = useState<"all" | Severity>("all")
  const [search, setSearch] = useState("")

  const loadAll = useCallback(async () => {
    const [profRes, docMetaRes, alertsRes, readsRes] = await Promise.all([
      supabase.from("profiles").select("id, full_name, phone, role").order("full_name", { ascending: true }),
      supabase.from("doctors").select("id, specialties ( name )"),
      supabase.from("admin_alerts").select("*").order("created_at", { ascending: false }),
      supabase.from("admin_alert_reads").select("alert_id, user_id"),
    ])

    const specMap = new Map<string, string>()
    const metas = (docMetaRes.data as unknown as { id: string; specialties: { name: string } | null }[] | null) ?? []
    for (const m of metas) {
      if (m.specialties?.name) specMap.set(m.id, m.specialties.name)
    }

    const profiles = (profRes.data as ProfileItem[] | null) ?? []
    setDoctors(
      profiles
        .filter((p) => p.role === "doctor")
        .map((p) => ({ ...p, specialty: specMap.get(p.id) ?? "" }))
    )
    setPatients(profiles.filter((p) => p.role === "patient"))

    if (alertsRes.error) {
      const msg = alertsRes.error.message.toLowerCase()
      if (msg.includes("admin_alerts") || msg.includes("schema cache") || msg.includes("does not exist")) {
        setTableMissing(true)
      } else {
        setFormError(alertsRes.error.message)
      }
      setLoading(false)
      return
    }

    setTableMissing(false)
    setAlerts((alertsRes.data as AlertRow[] | null) ?? [])

    const counts = new Map<string, number>()
    for (const r of (readsRes.data as ReadRow[] | null) ?? []) {
      counts.set(r.alert_id, (counts.get(r.alert_id) ?? 0) + 1)
    }
    setReadCounts(counts)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!allowed) return
    const timer = window.setTimeout(() => {
      void loadAll()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [allowed, loadAll])

  const nameMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const d of doctors) map.set(d.id, d.full_name)
    for (const p of patients) map.set(p.id, p.full_name)
    return map
  }, [doctors, patients])

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    setFormError("")
    setSentNotice("")

    const needsRecipient = audience === "one_doctor" || audience === "one_patient"
    if (needsRecipient && !recipientId) {
      setFormError(
        audience === "one_doctor"
          ? t("Please choose a doctor.", "እባክዎ ሐኪም ይምረጡ።")
          : t("Please choose a patient.", "እባክዎ ታካሚ ይምረጡ።")
      )
      return
    }

    if (!title.trim() || !body.trim()) {
      setFormError(t("Please write a title and message.", "እባክዎ ርዕስና መልእክት ይጻፉ።"))
      return
    }

    setSending(true)
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const { error } = await supabase.from("admin_alerts").insert({
      sender_id: user?.id ?? null,
      audience,
      recipient_id: needsRecipient ? recipientId : null,
      severity,
      title: title.trim(),
      body: body.trim(),
    })

    setSending(false)
    if (error) {
      if (error.message.toLowerCase().includes("admin_alerts")) {
        setTableMissing(true)
      }
      setFormError(error.message)
      return
    }

    setTitle("")
    setBody("")
    setSentNotice(t("Alert sent successfully.", "ማስጠንቀቂያው/መልእክቱ በተሳካ ሁኔታ ተልኳል።"))
    void loadAll()
  }

  async function handleDelete(id: string) {
    const { error } = await supabase.from("admin_alerts").delete().eq("id", id)
    if (!error) {
      setAlerts((prev) => prev.filter((a) => a.id !== id))
    }
  }

  async function copySql() {
    try {
      await navigator.clipboard.writeText(ADMIN_ALERTS_MIGRATION_SQL)
      setCopiedSql(true)
      window.setTimeout(() => setCopiedSql(false), 2500)
    } catch {
      return
    }
  }

  if (!allowed) return <LoadingSpinner label={t("Checking access...", "ፈቃድ እየተረጋገጠ ነው...")} />
  if (loading) return <LoadingSpinner label={t("Loading alerts...", "ማስጠንቀቂያዎች እየተጫኑ ነው...")} />

  const audienceLabel = (a: AlertRow) => {
    if (a.audience === "all_doctors") return t("All Doctors", "ሁሉም ሐኪሞች")
    if (a.audience === "all_patients") return t("All Patients", "ሁሉም ታካሚዎች")
    const name = a.recipient_id ? nameMap.get(a.recipient_id) : ""
    if (a.audience === "one_doctor") return doctorLabel(name || t("Doctor", "ሐኪም"), lang)
    return name || t("Patient", "ታካሚ")
  }

  const severityLabel = (s: Severity) => {
    if (s === "warning") return t("Warning", "ማስጠንቀቂያ")
    if (s === "message") return t("Message", "መልእክት")
    return t("Information", "መረጃ")
  }

  const filteredAlerts = alerts.filter((a) => {
    if (historyFilter !== "all" && a.audience !== historyFilter) return false
    if (severityFilter !== "all" && a.severity !== severityFilter) return false
    const q = search.trim().toLowerCase()
    if (q) {
      const targetName = (a.recipient_id ? nameMap.get(a.recipient_id) ?? "" : "").toLowerCase()
      if (
        !a.title.toLowerCase().includes(q) &&
        !a.body.toLowerCase().includes(q) &&
        !targetName.includes(q)
      ) {
        return false
      }
    }
    return true
  })

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold">{t("Alerts & Messages", "ማስጠንቀቂያዎች እና መልእክቶች")}</h1>
        <p className="text-sm text-ink/60 mt-1">
          {t(
            "Send warnings, announcements, or direct messages to one or all doctors and patients.",
            "ለአንድ ወይም ለሁሉም ሐኪሞች እና ታካሚዎች ማስጠንቀቂያ፣ መረጃ ወይም ቀጥታ መልእክት ይላኩ።"
          )}
        </p>
      </div>

      {tableMissing && (
        <div role="alert" className="card border-l-4 border-l-danger p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-danger font-bold">
              <AlertTriangle className="h-5 w-5" />
              {t("Database setup needed for Alerts", "ለማስጠንቀቂያዎች የዳታቤዝ ማዋቀር ያስፈልጋል")}
            </div>
            <button
              type="button"
              onClick={() => void copySql()}
              className="btn-animated inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold hover:bg-primary-dark"
            >
              {copiedSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedSql ? t("Copied SQL", "ተቀድቷል") : t("Copy Migration SQL", "SQL ቅዳ")}
            </button>
          </div>
          <p className="text-sm text-ink/75">
            {t(
              "Run the migration in supabase/migrations/014_admin_alerts.sql inside your Supabase SQL Editor, then refresh this page.",
              "በ supabase/migrations/014_admin_alerts.sql ውስጥ ያለውን SQL በSupabase SQL Editor ውስጥ ያሂዱና ገጹን ያድሱ።"
            )}
          </p>
          <pre className="max-h-44 overflow-auto rounded-xl bg-tile p-3 text-[11px] text-ink/80">
            {ADMIN_ALERTS_MIGRATION_SQL}
          </pre>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[420px_minmax(0,1fr)] lg:items-start">
        <form onSubmit={handleSend} className="card p-5 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            {t("Compose Alert or Message", "አዲስ ማስጠንቀቂያ ወይም መልእክት")}
          </h2>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-ink/65">{t("Type", "አይነት")}</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["info", t("Information", "መረጃ"), Info],
                  ["warning", t("Warning", "ማስጠንቀቂያ"), AlertTriangle],
                  ["message", t("Message", "መልእክት"), MessageSquare],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSeverity(id)}
                  aria-pressed={severity === id}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    severity === id ? "border-primary bg-primary" : "border-border bg-surface hover:border-primary"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-ink/65">{t("Send To", "ተቀባይ")}</p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["all_doctors", t("All Doctors", "ሁሉም ሐኪሞች"), Stethoscope],
                  ["one_doctor", t("One Doctor", "አንድ ሐኪም"), Stethoscope],
                  ["all_patients", t("All Patients", "ሁሉም ታካሚዎች"), Users],
                  ["one_patient", t("One Patient", "አንድ ታካሚ"), Users],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setAudience(id)
                    setRecipientId("")
                  }}
                  aria-pressed={audience === id}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                    audience === id ? "border-primary bg-primary" : "border-border bg-surface hover:border-primary"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {audience === "one_doctor" && (
            <div>
              <label htmlFor="doctor-recipient" className="mb-1.5 block text-xs font-semibold text-ink/65">
                {t("Choose Doctor", "ሐኪም ይምረጡ")}
              </label>
              <select
                id="doctor-recipient"
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                required
              >
                <option value="">{t("Select a doctor...", "ሐኪም ይምረጡ...")}</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {doctorLabel(d.full_name, lang)}
                    {d.specialty ? ` (${specialtyLabel(d.specialty, lang)})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {audience === "one_patient" && (
            <div>
              <label htmlFor="patient-recipient" className="mb-1.5 block text-xs font-semibold text-ink/65">
                {t("Choose Patient", "ታካሚ ይምረጡ")}
              </label>
              <select
                id="patient-recipient"
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                required
              >
                <option value="">{t("Select a patient...", "ታካሚ ይምረጡ...")}</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                    {p.phone ? ` (${p.phone})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="alert-title" className="mb-1.5 block text-xs font-semibold text-ink/65">
              {t("Subject / Title", "ርዕስ")}
            </label>
            <input
              id="alert-title"
              type="text"
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("e.g. Schedule update or system notice", "ለምሳሌ፦ የመርሐ ግብር ማሳሰቢያ")}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
              required
            />
          </div>

          <div>
            <label htmlFor="alert-body" className="mb-1.5 block text-xs font-semibold text-ink/65">
              {t("Message", "መልእክት")}
            </label>
            <textarea
              id="alert-body"
              rows={4}
              maxLength={1000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t("Write your warning, notice, or message...", "ማስጠንቀቂያዎን ወይም መልእክትዎን እዚህ ይጻፉ...")}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
              required
            />
          </div>

          {formError && (
            <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-xs text-danger">
              {formError}
            </p>
          )}
          {sentNotice && (
            <p role="status" className="rounded-xl bg-success-soft px-3.5 py-2.5 text-xs font-semibold text-success">
              {sentNotice}
            </p>
          )}

          <button
            type="submit"
            disabled={sending || tableMissing}
            className="btn-animated flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold hover:bg-primary-dark disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {t("Send Alert", "ላክ")}
          </button>
        </form>

        <section className="space-y-4">
          <div className="card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">
                {t("Sent Alerts & Messages", "የተላኩ ማስጠንቀቂያዎች እና መልእክቶች")} ({filteredAlerts.length})
              </h2>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("Search alerts...", "ፈልግ...")}
                  className="w-full rounded-xl border border-border bg-surface py-2 pl-9 pr-3 text-sm text-ink focus:border-primary focus:outline-none"
                />
              </div>

              <select
                aria-label={t("Filter by audience", "በተቀባይ አጣራ")}
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value as "all" | Audience)}
                className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
              >
                <option value="all">{t("All Audiences", "ሁሉም ተቀባዮች")}</option>
                <option value="all_doctors">{t("All Doctors", "ሁሉም ሐኪሞች")}</option>
                <option value="one_doctor">{t("Single Doctor", "አንድ ሐኪም")}</option>
                <option value="all_patients">{t("All Patients", "ሁሉም ታካሚዎች")}</option>
                <option value="one_patient">{t("Single Patient", "አንድ ታካሚ")}</option>
              </select>

              <select
                aria-label={t("Filter by type", "በአይነት አጣራ")}
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as "all" | Severity)}
                className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
              >
                <option value="all">{t("All Types", "ሁሉም አይነቶች")}</option>
                <option value="info">{t("Information", "መረጃ")}</option>
                <option value="warning">{t("Warning", "ማስጠንቀቂያ")}</option>
                <option value="message">{t("Message", "መልእክት")}</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {filteredAlerts.map((alert) => {
              const reads = readCounts.get(alert.id) ?? 0
              return (
                <article
                  key={alert.id}
                  className={`card border-l-4 ${BORDER_STYLES[alert.severity]} p-4 space-y-2`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${SEVERITY_STYLES[alert.severity]}`}>
                          {severityLabel(alert.severity)}
                        </span>
                        <span className="rounded-full bg-tile px-2.5 py-0.5 text-[11px] font-semibold text-ink/75">
                          {audienceLabel(alert)}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-bold text-sm">{alert.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(alert.id)}
                      aria-label={t("Delete alert", "አጥፋ")}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink/45 hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-ink/80">{alert.body}</p>
                  <div className="flex items-center justify-between text-[11px] text-ink/50 pt-1">
                    <span>{formatSlot(alert.created_at, lang)}</span>
                    <span>
                      {reads} {t("read", "ያነበቡ")}
                    </span>
                  </div>
                </article>
              )
            })}

            {filteredAlerts.length === 0 && (
              <div className="card p-8 text-center text-sm text-ink/60">
                {t("No alerts or messages sent yet.", "እስካሁን የተላከ ማስጠንቀቂያ ወይም መልእክት የለም።")}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
