"use client"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  Search,
  TrendingUp,
  Wallet,
} from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useRequireRole } from "@/lib/useRequireRole"
import { useLang } from "@/lib/useLang"
import LoadingSpinner from "@/components/LoadingSpinner"
import { Specialty } from "@/components/T"
import { appointmentDayISO } from "@/lib/appointments"
import { fetchAdminHospitalData, type AdminHospitalData } from "@/lib/adminData"
import { doctorLabel } from "@/lib/doctorName"
import { addDaysISO, formatSlot, todayInAddis } from "@/lib/ethioDate"
import { specialtyLabel } from "@/lib/specialties"

type PayStatusFilter = "all" | "paid" | "pending" | "failed"
type DatePreset = "all" | "today" | "7d" | "30d" | "custom"

const PAY_BADGE: Record<string, string> = {
  paid: "bg-success-soft text-success",
  pending: "bg-peach text-accent-dark",
  failed: "bg-danger-soft text-danger",
}

export default function AdminFinancePage() {
  const allowed = useRequireRole(["admin"])
  const { lang, t } = useLang()
  const [data, setData] = useState<AdminHospitalData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")

  const [preset, setPreset] = useState<DatePreset>("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [statusFilter, setStatusFilter] = useState<PayStatusFilter>("all")
  const [doctorFilter, setDoctorFilter] = useState("all")
  const [specialtyFilter, setSpecialtyFilter] = useState("all")
  const [search, setSearch] = useState("")

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true)
    const res = await fetchAdminHospitalData()
    if (res.error) setError(res.error)
    else if (res.data) {
      setData(res.data)
      setError("")
    }
    setLoading(false)
    setRefreshing(false)
  }, [])

  useEffect(() => {
    if (!allowed) return
    const timer = window.setTimeout(() => {
      void load(false)
    }, 0)
    const channel = supabase
      .channel("admin-finance-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => {
        void load(true)
      })
      .subscribe()
    return () => {
      window.clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [allowed, load])

  const today = useMemo(() => todayInAddis(), [])

  function applyPreset(next: DatePreset) {
    setPreset(next)
    if (next === "all") {
      setFromDate("")
      setToDate("")
    } else if (next === "today") {
      setFromDate(today)
      setToDate(today)
    } else if (next === "7d") {
      setFromDate(addDaysISO(today, -6))
      setToDate(today)
    } else if (next === "30d") {
      setFromDate(addDaysISO(today, -29))
      setToDate(today)
    }
  }

  const computed = useMemo(() => {
    if (!data) return null

    const filteredPayments = data.payments.filter((p) => {
      const day = appointmentDayISO(p.created_at)
      if (fromDate && day < fromDate) return false
      if (toDate && day > toDate) return false
      if (statusFilter !== "all" && p.status !== statusFilter) return false
      if (doctorFilter !== "all" && p.doctorId !== doctorFilter) return false
      if (specialtyFilter !== "all" && p.specialty !== specialtyFilter) return false
      const q = search.trim().toLowerCase()
      if (q) {
        const match =
          p.patientName.toLowerCase().includes(q) ||
          p.doctorName.toLowerCase().includes(q) ||
          p.specialty.toLowerCase().includes(q) ||
          p.provider.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q)
        if (!match) return false
      }
      return true
    })

    const paidList = filteredPayments.filter((p) => p.status === "paid")
    const pendingList = filteredPayments.filter((p) => p.status === "pending")
    const failedList = filteredPayments.filter((p) => p.status === "failed")

    const totalCollected = paidList.reduce((s, p) => s + p.amount, 0)
    const totalPending = pendingList.reduce((s, p) => s + p.amount, 0)
    const totalFailed = failedList.reduce((s, p) => s + p.amount, 0)
    const avgFee = paidList.length > 0 ? Math.round(totalCollected / paidList.length) : 0

    const todayCollected = data.payments
      .filter((p) => p.status === "paid" && appointmentDayISO(p.created_at) === today)
      .reduce((s, p) => s + p.amount, 0)

    const monthPrefix = today.slice(0, 7)
    const monthCollected = data.payments
      .filter((p) => p.status === "paid" && appointmentDayISO(p.created_at).startsWith(monthPrefix))
      .reduce((s, p) => s + p.amount, 0)

    const paidApptIds = new Set(data.payments.filter((p) => p.status === "paid").map((p) => p.appointment_id))
    const unpaidAppointmentsCount = data.appointments.filter(
      (a) => a.status !== "cancelled" && !paidApptIds.has(a.id)
    ).length

    const trendDays = Array.from({ length: 14 }, (_, i) => addDaysISO(today, i - 13))
    const dailyRevenue = trendDays.map((day) => ({
      day,
      paid: data.payments
        .filter((p) => p.status === "paid" && appointmentDayISO(p.created_at) === day)
        .reduce((s, p) => s + p.amount, 0),
      pending: data.payments
        .filter((p) => p.status === "pending" && appointmentDayISO(p.created_at) === day)
        .reduce((s, p) => s + p.amount, 0),
    }))

    const bySpecialtyMap = new Map<string, { specialty: string; amount: number; count: number }>()
    for (const p of paidList) {
      const key = p.specialty || "Other"
      const cur = bySpecialtyMap.get(key) ?? { specialty: key, amount: 0, count: 0 }
      cur.amount += p.amount
      cur.count += 1
      bySpecialtyMap.set(key, cur)
    }
    const bySpecialty = Array.from(bySpecialtyMap.values()).sort((a, b) => b.amount - a.amount)

    const byDoctorMap = new Map<string, { doctorId: string; name: string; specialty: string; amount: number; count: number }>()
    for (const p of paidList) {
      const key = p.doctorId || p.doctorName
      const cur = byDoctorMap.get(key) ?? {
        doctorId: p.doctorId,
        name: p.doctorName,
        specialty: p.specialty,
        amount: 0,
        count: 0,
      }
      cur.amount += p.amount
      cur.count += 1
      byDoctorMap.set(key, cur)
    }
    const byDoctor = Array.from(byDoctorMap.values()).sort((a, b) => b.amount - a.amount)

    return {
      filteredPayments,
      paidList,
      pendingList,
      failedList,
      totalCollected,
      totalPending,
      totalFailed,
      avgFee,
      todayCollected,
      monthCollected,
      unpaidAppointmentsCount,
      dailyRevenue,
      bySpecialty,
      byDoctor,
    }
  }, [data, fromDate, toDate, statusFilter, doctorFilter, specialtyFilter, search, today])

  function exportCsv() {
    if (!computed) return
    const header = ["Payment ID", "Paid At", "Patient", "Doctor", "Specialty", "Provider", "Amount", "Currency", "Status"]
    const lines = [
      header.join(","),
      ...computed.filteredPayments.map((p) =>
        [
          p.id,
          p.created_at,
          `"${p.patientName.replace(/"/g, '""')}"`,
          `"${p.doctorName.replace(/"/g, '""')}"`,
          `"${p.specialty.replace(/"/g, '""')}"`,
          p.provider,
          p.amount,
          p.currency,
          p.status,
        ].join(",")
      ),
    ]
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `ethio-hospital-finance-${today}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!allowed) return <LoadingSpinner label={t("Checking access...", "ፈቃድ እየተረጋገጠ ነው...")} />
  if (loading) return <LoadingSpinner label={t("Loading financial records...", "የፋይናንስ መረጃ እየተጫነ ነው...")} />
  if (error || !data || !computed) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error || t("Could not load finance data.", "የፋይናንስ መረጃን መጫን አልተቻለም።")}
        </p>
      </div>
    )
  }

  const maxDailyRev = Math.max(1, ...computed.dailyRevenue.map((d) => d.paid + d.pending))
  const maxSpecRev = Math.max(1, ...computed.bySpecialty.map((s) => s.amount))

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">{t("Hospital Finance", "የሆስፒታል ፋይናንስ")}</h1>
          <p className="text-sm text-ink/60 mt-1">
            {t(
              "Track consultation payments, daily revenue trends, department earnings, and transaction logs.",
              "የምክክር ክፍያዎችን፣ የዕለት ገቢን፣ የክፍሎችን ገቢ እና የግብይት ዝርዝርን ይከታተሉ።"
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={computed.filteredPayments.length === 0}
            className="btn-animated inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold hover:border-primary disabled:opacity-50"
          >
            <Download className="h-4 w-4 text-primary" />
            {t("Export CSV", "CSV አውርድ")}
          </button>
          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            aria-label={t("Refresh", "አድስ")}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink/70 hover:border-primary hover:text-primary"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="card p-4">
          <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-success-soft text-success">
            <Wallet className="h-4 w-4" />
          </span>
          <p className="text-xl font-bold font-serif">{computed.totalCollected.toLocaleString()} ETB</p>
          <p className="text-xs text-ink/60">{t("Collected (Filtered)", "የተሰበሰበ ገቢ")}</p>
        </div>
        <div className="card p-4">
          <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-tile text-primary">
            <TrendingUp className="h-4 w-4" />
          </span>
          <p className="text-xl font-bold font-serif">{computed.todayCollected.toLocaleString()} ETB</p>
          <p className="text-xs text-ink/60">{t("Today's Revenue", "የዛሬ ገቢ")}</p>
        </div>
        <div className="card p-4">
          <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-tile text-primary">
            <CheckCircle2 className="h-4 w-4" />
          </span>
          <p className="text-xl font-bold font-serif">{computed.monthCollected.toLocaleString()} ETB</p>
          <p className="text-xs text-ink/60">{t("This Month", "የዚህ ወር ገቢ")}</p>
        </div>
        <div className="card p-4">
          <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-peach text-accent-dark">
            <Clock className="h-4 w-4" />
          </span>
          <p className="text-xl font-bold font-serif">{computed.totalPending.toLocaleString()} ETB</p>
          <p className="text-xs text-ink/60">
            {t("Pending Payments", "በመጠባበቅ ላይ")} ({computed.pendingList.length})
          </p>
        </div>
        <div className="card p-4">
          <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AlertCircle className="h-4 w-4" />
          </span>
          <p className="text-xl font-bold font-serif">{computed.totalFailed.toLocaleString()} ETB</p>
          <p className="text-xs text-ink/60">
            {t("Failed", "ያልተሳኩ")} ({computed.failedList.length})
          </p>
        </div>
        <div className="card p-4">
          <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-tile text-ink/70">
            <Wallet className="h-4 w-4" />
          </span>
          <p className="text-xl font-bold font-serif">{computed.avgFee.toLocaleString()} ETB</p>
          <p className="text-xs text-ink/60">
            {t("Avg Fee", "አማካይ ክፍያ")} · {computed.unpaidAppointmentsCount} {t("unpaid appts", "ያልተከፈለ")}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="card min-w-0 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">{t("14-Day Revenue Trend", "የ14 ቀናት የገቢ ሂደት")}</h2>
              <p className="text-xs text-ink/55">{t("Daily paid vs. pending payments (ETB)", "በየቀኑ የተከፈለ እና በመጠባበቅ ላይ ያለ (ብር)")}</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-ink/70">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-success" />
                {t("Paid", "የተከፈለ")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-accent" />
                {t("Pending", "በመጠባበቅ ላይ")}
              </span>
            </div>
          </div>

          <div
            style={{ gridTemplateColumns: "repeat(14, minmax(0, 1fr))" }}
            className="grid gap-1 sm:gap-1.5 items-end h-40 pt-2"
          >
            {computed.dailyRevenue.map((d) => {
              const pH = Math.round((d.paid / maxDailyRev) * 100)
              const wH = Math.round((d.pending / maxDailyRev) * 100)
              const isToday = d.day === today
              return (
                <div key={d.day} className="flex flex-col items-center gap-1.5 h-full justify-end min-w-0">
                  <div className="flex items-end gap-px sm:gap-0.5 w-full justify-center flex-1">
                    <div
                      title={`${d.day}: ${d.paid.toLocaleString()} ETB paid`}
                      style={{ height: `${Math.max(pH, d.paid > 0 ? 10 : 3)}%` }}
                      className={`w-1 sm:w-2 rounded-t ${d.paid > 0 ? "bg-success" : "bg-tile"}`}
                    />
                    <div
                      title={`${d.day}: ${d.pending.toLocaleString()} ETB pending`}
                      style={{ height: `${Math.max(wH, d.pending > 0 ? 10 : 3)}%` }}
                      className={`w-1 sm:w-2 rounded-t ${d.pending > 0 ? "bg-accent" : "bg-tile"}`}
                    />
                  </div>
                  <span className={`text-[9px] sm:text-[10px] ${isToday ? "font-bold text-primary" : "text-ink/50"}`}>
                    {isToday ? t("Today", "ዛሬ") : d.day.slice(8)}
                  </span>
                </div>
              )
            })}
          </div>
        </section>

        <section className="card min-w-0 p-4 sm:p-5 space-y-4">
          <h2 className="text-base font-bold">{t("Revenue by Specialty", "በስፔሻሊቲ የተሰበሰበ ገቢ")}</h2>
          {computed.bySpecialty.length === 0 ? (
            <p className="text-sm text-ink/60 py-8 text-center">{t("No paid transactions in range.", "በዚህ ጊዜ የተከፈለ ግብይት የለም።")}</p>
          ) : (
            <div className="space-y-3">
              {computed.bySpecialty.slice(0, 6).map((row) => {
                const pct = Math.round((row.amount / maxSpecRev) * 100)
                return (
                  <div key={row.specialty} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold truncate">{specialtyLabel(row.specialty, lang)}</span>
                      <span className="shrink-0 font-semibold text-success">
                        {row.amount.toLocaleString()} ETB{" "}
                        <span className="font-normal text-ink/55">({row.count})</span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-tile">
                      <div style={{ width: `${Math.max(pct, 5)}%` }} className="h-full rounded-full bg-success" />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {computed.byDoctor.length > 0 && (
        <section className="card p-5 space-y-3">
          <h2 className="text-base font-bold">{t("Revenue by Doctor", "በሐኪም የተሰበሰበ ገቢ")}</h2>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {computed.byDoctor.map((doc) => (
              <div key={doc.doctorId || doc.name} className="rounded-2xl bg-tile p-3.5">
                <p className="text-sm font-semibold truncate">{doctorLabel(doc.name, lang)}</p>
                <p className="text-xs text-primary truncate">
                  <Specialty name={doc.specialty} />
                </p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-base font-bold text-success">{doc.amount.toLocaleString()} ETB</span>
                  <span className="text-[11px] text-ink/60">
                    {doc.count} {t("paid", "ክፍያ")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">
            {t("Transactions Ledger", "የግብይት መዝገብ")} ({computed.filteredPayments.length})
          </h2>
          <div className="inline-flex rounded-full bg-tile p-1">
            {(
              [
                ["all", t("All", "ሁሉም")],
                ["today", t("Today", "ዛሬ")],
                ["7d", t("7D", "7 ቀን")],
                ["30d", t("30D", "30 ቀን")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => applyPreset(id)}
                aria-pressed={preset === id}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  preset === id ? "bg-primary" : "text-ink/70 hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search patient, doctor, or ID...", "ታካሚ፣ ሐኪም ወይም መለያ ይፈልጉ...")}
              className="w-full rounded-xl border border-border bg-surface py-2 pl-10 pr-3 text-sm text-ink focus:border-primary focus:outline-none"
            />
          </div>

          <input
            type="date"
            aria-label={t("From date", "ከቀን")}
            value={fromDate}
            onChange={(e) => {
              setPreset("custom")
              setFromDate(e.target.value)
            }}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
          />

          <input
            type="date"
            aria-label={t("To date", "እስከ ቀን")}
            value={toDate}
            onChange={(e) => {
              setPreset("custom")
              setToDate(e.target.value)
            }}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
          />

          <select
            aria-label={t("Filter by payment status", "በክፍያ ሁኔታ አጣራ")}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PayStatusFilter)}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
          >
            <option value="all">{t("All Statuses", "ሁሉም ሁኔታዎች")}</option>
            <option value="paid">{t("Paid", "የተከፈለ")}</option>
            <option value="pending">{t("Pending", "በመጠባበቅ ላይ")}</option>
            <option value="failed">{t("Failed", "ያልተሳካ")}</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <select
            aria-label={t("Filter by doctor", "በሐኪም አጣራ")}
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
          >
            <option value="all">{t("All Doctors", "ሁሉም ሐኪሞች")}</option>
            {data.doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {doctorLabel(d.name, lang)}
              </option>
            ))}
          </select>

          <select
            aria-label={t("Filter by specialty", "በስፔሻሊቲ አጣራ")}
            value={specialtyFilter}
            onChange={(e) => setSpecialtyFilter(e.target.value)}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
          >
            <option value="all">{t("All Specialties", "ሁሉም ስፔሻሊቲዎች")}</option>
            {data.specialties.map((s) => (
              <option key={s} value={s}>
                {specialtyLabel(s, lang)}
              </option>
            ))}
          </select>

          {(fromDate || toDate || statusFilter !== "all" || doctorFilter !== "all" || specialtyFilter !== "all" || search) && (
            <button
              type="button"
              onClick={() => {
                applyPreset("all")
                setStatusFilter("all")
                setDoctorFilter("all")
                setSpecialtyFilter("all")
                setSearch("")
              }}
              className="rounded-xl px-3 py-2 text-xs font-semibold text-primary hover:underline"
            >
              {t("Clear filters", "ማጣሪያዎችን አጽዳ")}
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {computed.filteredPayments.map((p) => (
            <div
              key={p.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border p-3.5"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-sm">{p.patientName}</p>
                  <span className="text-xs text-ink/50">→</span>
                  <p className="text-sm font-medium">{doctorLabel(p.doctorName, lang)}</p>
                  {p.specialty && (
                    <span className="text-xs text-primary">
                      (<Specialty name={p.specialty} />)
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink/60">
                  {formatSlot(p.created_at, lang)} · {p.provider.toUpperCase()}
                  {p.appointmentScheduledAt && (
                    <> · {t("Appt:", "ቀጠሮ፦")} {formatSlot(p.appointmentScheduledAt, lang)}</>
                  )}
                </p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <span className="font-bold text-base">
                  {p.amount.toLocaleString()} {p.currency}
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${PAY_BADGE[p.status] || "bg-tile text-ink/70"}`}>
                  {p.status}
                </span>
              </div>
            </div>
          ))}

          {computed.filteredPayments.length === 0 && (
            <p className="py-8 text-center text-sm text-ink/60">
              {t("No transactions match your filters.", "ከማጣሪያዎ ጋር የሚዛመድ ግብይት አልተገኘም።")}
            </p>
          )}
        </div>
      </section>
    </div>
  )
}
