"use client"
import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  Activity,
  Bell,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Stethoscope,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useLang } from "@/lib/useLang"
import LoadingSpinner from "@/components/LoadingSpinner"
import { AppointmentTimestamps, StatusBadge } from "@/components/AppointmentUI"
import { Specialty } from "@/components/T"
import { appointmentDayISO } from "@/lib/appointments"
import { fetchAdminHospitalData, type AdminHospitalData } from "@/lib/adminData"
import { doctorLabel } from "@/lib/doctorName"
import { addDaysISO, formatDay, todayInAddis } from "@/lib/ethioDate"
import { specialtyLabel } from "@/lib/specialties"

type Timeframe = "7d" | "14d" | "30d" | "all"
type DirectoryTab = "doctors" | "patients"
type RecentFilter = "all" | "booked_today" | "visits_today" | "pending" | "confirmed"

export default function AdminDashboardView({ firstName }: { firstName?: string }) {
  const { lang, t } = useLang()
  const [data, setData] = useState<AdminHospitalData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")
  const [timeframe, setTimeframe] = useState<Timeframe>("30d")
  const [specialtyFilter, setSpecialtyFilter] = useState("all")
  const [recentFilter, setRecentFilter] = useState<RecentFilter>("all")
  const [directoryTab, setDirectoryTab] = useState<DirectoryTab>("doctors")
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
    const timer = window.setTimeout(() => {
      void load(false)
    }, 0)
    const channel = supabase
      .channel("admin-dashboard-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, () => {
        void load(true)
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => {
        void load(true)
      })
      .subscribe()

    return () => {
      window.clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [load])

  const today = todayInAddis()

  const computed = useMemo(() => {
    if (!data) return null

    const daysWindow = timeframe === "7d" ? 7 : timeframe === "14d" ? 14 : timeframe === "30d" ? 30 : null
    const cutoff = daysWindow ? addDaysISO(today, -(daysWindow - 1)) : ""

    const apptsInSpec =
      specialtyFilter === "all"
        ? data.appointments
        : data.appointments.filter((a) => a.specialty === specialtyFilter)

    const apptsInRange = cutoff
      ? apptsInSpec.filter((a) => appointmentDayISO(a.created_at) >= cutoff || appointmentDayISO(a.scheduled_at) >= cutoff)
      : apptsInSpec

    const paymentsInSpec =
      specialtyFilter === "all"
        ? data.payments
        : data.payments.filter((p) => p.specialty === specialtyFilter)

    const paymentsInRange = cutoff
      ? paymentsInSpec.filter((p) => appointmentDayISO(p.created_at) >= cutoff)
      : paymentsInSpec

    const newPatientsInRange = cutoff
      ? data.patients.filter((p) => appointmentDayISO(p.joinedAt) >= cutoff).length
      : data.patients.length

    const bookedToday = apptsInSpec.filter((a) => appointmentDayISO(a.created_at) === today).length
    const scheduledToday = apptsInSpec.filter(
      (a) => appointmentDayISO(a.scheduled_at) === today && a.status !== "cancelled"
    ).length

    let pending = 0
    let confirmed = 0
    let completed = 0
    let cancelled = 0
    for (const a of apptsInRange) {
      if (a.status === "pending") pending++
      else if (a.status === "confirmed") confirmed++
      else if (a.status === "completed") completed++
      else if (a.status === "cancelled") cancelled++
    }

    const activeTotal = pending + confirmed + completed
    const completionRate = activeTotal > 0 ? Math.round((completed / activeTotal) * 100) : 0

    const paidRevenue = paymentsInRange
      .filter((p) => p.status === "paid")
      .reduce((sum, p) => sum + p.amount, 0)
    const pendingRevenue = paymentsInRange
      .filter((p) => p.status === "pending")
      .reduce((sum, p) => sum + p.amount, 0)

    const chartDaysCount = timeframe === "7d" ? 7 : 14
    const trendDays = Array.from({ length: chartDaysCount }, (_, i) => addDaysISO(today, i - (chartDaysCount - 1)))
    const trend = trendDays.map((day) => ({
      day,
      booked: apptsInSpec.filter((a) => appointmentDayISO(a.created_at) === day).length,
      scheduled: apptsInSpec.filter((a) => appointmentDayISO(a.scheduled_at) === day && a.status !== "cancelled").length,
      completed: apptsInSpec.filter((a) => appointmentDayISO(a.scheduled_at) === day && a.status === "completed").length,
      revenue: paymentsInSpec
        .filter((p) => p.status === "paid" && appointmentDayISO(p.created_at) === day)
        .reduce((sum, p) => sum + p.amount, 0),
      newPatients: data.patients.filter((p) => appointmentDayISO(p.joinedAt) === day).length,
    }))

    const specMap = new Map<string, { specialty: string; total: number; completed: number; revenue: number }>()
    for (const a of apptsInRange) {
      const key = a.specialty || "Other"
      const cur = specMap.get(key) ?? { specialty: key, total: 0, completed: 0, revenue: 0 }
      cur.total += 1
      if (a.status === "completed") cur.completed += 1
      specMap.set(key, cur)
    }
    for (const p of paymentsInRange) {
      if (p.status !== "paid") continue
      const key = p.specialty || "Other"
      const cur = specMap.get(key) ?? { specialty: key, total: 0, completed: 0, revenue: 0 }
      cur.revenue += p.amount
      specMap.set(key, cur)
    }
    const bySpecialty = Array.from(specMap.values()).sort((a, b) => b.total - a.total)

    return {
      apptsInRange,
      newPatientsInRange,
      bookedToday,
      scheduledToday,
      pending,
      confirmed,
      completed,
      cancelled,
      completionRate,
      paidRevenue,
      pendingRevenue,
      trend,
      bySpecialty,
      apptsInSpec,
    }
  }, [data, timeframe, specialtyFilter, today])

  if (loading) return <LoadingSpinner label={t("Loading hospital data...", "የሆስፒታል መረጃ እየተጫነ ነው...")} />
  if (error || !data || !computed) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error || t("Could not load dashboard.", "ዳሽቦርዱን መጫን አልተቻለም።")}
        </p>
      </div>
    )
  }

  const maxTrend = Math.max(1, ...computed.trend.map((d) => Math.max(d.booked, d.scheduled)))
  const maxRev = Math.max(1, ...computed.trend.map((d) => d.revenue))
  const maxSpec = Math.max(1, ...computed.bySpecialty.map((s) => s.total))
  const totalStatus = computed.pending + computed.confirmed + computed.completed + computed.cancelled

  const radius = 44
  const circumference = 2 * Math.PI * radius
  const donutSegments = [
    { key: "pending", count: computed.pending, stroke: "var(--color-accent)", label: t("Pending", "በመጠባበቅ ላይ"), dot: "bg-accent" },
    { key: "confirmed", count: computed.confirmed, stroke: "var(--color-success)", label: t("Confirmed", "የተረጋገጠ"), dot: "bg-success" },
    { key: "completed", count: computed.completed, stroke: "var(--color-primary)", label: t("Completed", "የተጠናቀቀ"), dot: "bg-primary" },
    { key: "cancelled", count: computed.cancelled, stroke: "var(--color-danger)", label: t("Cancelled", "የተሰረዘ"), dot: "bg-danger" },
  ]
  const donutArcs = donutSegments.reduce<{ key: string; stroke: string; len: number; offset: number }[]>((acc, seg) => {
    const len = totalStatus > 0 ? (seg.count / totalStatus) * circumference : 0
    const prevEnd = acc.length > 0 ? acc[acc.length - 1].offset + acc[acc.length - 1].len : 0
    acc.push({ key: seg.key, stroke: seg.stroke, len, offset: prevEnd })
    return acc
  }, [])

  const q = search.trim().toLowerCase()
  const filteredDoctors = data.doctors.filter(
    (d) =>
      (specialtyFilter === "all" || d.specialty === specialtyFilter) &&
      (!q || d.name.toLowerCase().includes(q) || d.specialty.toLowerCase().includes(q))
  )
  const filteredPatients = data.patients.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || (p.phone ?? "").toLowerCase().includes(q)
  )

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {firstName && (
              <p className="text-sm font-semibold text-accent mb-0.5">
                {t(`Hello, ${firstName}`, `ሰላም ${firstName}`)}
              </p>
            )}
            <h1 className="text-2xl md:text-3xl font-bold">{t("Hospital Admin Dashboard", "የሆስፒታል አስተዳዳሪ ዳሽቦርድ")}</h1>
            <p className="text-sm text-ink/60 mt-1">
              {t(
                "Live overview of doctors, patients, daily bookings, revenue, and alerts.",
                "የሐኪሞች፣ የታካሚዎች፣ የዕለቱ ቀጠሮዎች፣ የገቢ እና የማስጠንቀቂያዎች ቀጥታ እይታ።"
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            aria-label={t("Refresh data", "መረጃ አድስ")}
            className="lg:hidden flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-ink/70 hover:border-primary hover:text-primary"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 lg:flex lg:items-center">
          <Link
            href="/admin/live-feed"
            className="btn-animated flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-2xl lg:rounded-full bg-primary px-2.5 py-2.5 lg:px-4 lg:py-2 text-xs sm:text-sm font-semibold text-center hover:bg-primary-dark"
          >
            <Activity className="h-4 w-4 shrink-0" />
            <span className="truncate max-w-full">{t("Live Feed", "ቀጥታ ዝርዝር")}</span>
          </Link>
          <Link
            href="/admin/finance"
            className="btn-animated flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-2xl lg:rounded-full border border-border bg-surface px-2.5 py-2.5 lg:px-4 lg:py-2 text-xs sm:text-sm font-semibold text-center hover:border-primary"
          >
            <Wallet className="h-4 w-4 shrink-0 text-primary" />
            <span className="truncate max-w-full">{t("Finance", "ፋይናንስ")}</span>
          </Link>
          <Link
            href="/admin/alerts"
            className="btn-animated flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-2xl lg:rounded-full border border-border bg-surface px-2.5 py-2.5 lg:px-4 lg:py-2 text-xs sm:text-sm font-semibold text-center hover:border-primary"
          >
            <Bell className="h-4 w-4 shrink-0 text-accent" />
            <span className="truncate max-w-full">{t("Send Alert", "ማስጠንቀቂያ")}</span>
          </Link>
          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            aria-label={t("Refresh data", "መረጃ አድስ")}
            className="hidden lg:flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-ink/70 hover:border-primary hover:text-primary"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="grid grid-cols-4 sm:inline-flex rounded-full bg-tile p-1 w-full sm:w-auto">
          {(
            [
              ["7d", t("7 Days", "7 ቀን")],
              ["14d", t("14 Days", "14 ቀን")],
              ["30d", t("30 Days", "30 ቀን")],
              ["all", t("All Time", "ሁሉም")],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTimeframe(id)}
              aria-pressed={timeframe === id}
              className={`rounded-full px-2 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-center transition-colors ${
                timeframe === id ? "bg-primary" : "text-ink/70 hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          aria-label={t("Filter by specialty", "በስፔሻሊቲ አጣራ")}
          value={specialtyFilter}
          onChange={(e) => setSpecialtyFilter(e.target.value)}
          className="w-full sm:w-auto rounded-full border border-border bg-surface px-4 py-2 text-sm font-medium text-ink focus:border-primary focus:outline-none"
        >
          <option value="all">{t("All Specialties", "ሁሉም ስፔሻሊቲዎች")}</option>
          {data.specialties.map((s) => (
            <option key={s} value={s}>
              {specialtyLabel(s, lang)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="card p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-tile text-primary">
              <Stethoscope className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-medium text-ink/50">
              {data.specialties.length} {t("depts", "ክፍሎች")}
            </span>
          </div>
          <p className="text-2xl font-bold font-serif">{data.doctors.length}</p>
          <p className="text-xs text-ink/60">{t("Total Doctors", "ጠቅላላ ሐኪሞች")}</p>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-tile text-primary">
              <Users className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-medium text-success">
              +{computed.newPatientsInRange} {t("in range", "በዚህ ጊዜ")}
            </span>
          </div>
          <p className="text-2xl font-bold font-serif">{data.patients.length}</p>
          <p className="text-xs text-ink/60">{t("Total Patients", "ጠቅላላ ታካሚዎች")}</p>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-peach text-accent-dark">
              <TrendingUp className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-medium text-ink/55">
              {computed.scheduledToday} {t("visits today", "ዛሬ የሚታዩ")}
            </span>
          </div>
          <p className="text-2xl font-bold font-serif">{computed.bookedToday}</p>
          <p className="text-xs text-ink/60">{t("Booked Today", "ዛሬ የተያዙ")}</p>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-success-soft text-success">
              <Wallet className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-medium text-ink/55">
              {computed.pendingRevenue > 0 ? `+${computed.pendingRevenue.toLocaleString()} ${t("pending", "በመጠባበቅ")}` : "ETB"}
            </span>
          </div>
          <p className="text-2xl font-bold font-serif">{computed.paidRevenue.toLocaleString()} ETB</p>
          <p className="text-xs text-ink/60">{t("Collected Revenue", "የተሰበሰበ ገቢ")}</p>
        </div>

        <div className="card p-4">
          <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-tile text-primary">
            <CalendarCheck className="h-4 w-4" />
          </span>
          <p className="text-2xl font-bold font-serif">{computed.apptsInRange.length}</p>
          <p className="text-xs text-ink/60">{t("Appointments (range)", "ቀጠሮዎች (በምርጫው)")}</p>
        </div>

        <div className="card p-4">
          <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-peach text-accent-dark">
            <Clock className="h-4 w-4" />
          </span>
          <p className="text-2xl font-bold font-serif">{computed.pending}</p>
          <p className="text-xs text-ink/60">{t("Needs Confirmation", "ማረጋገጫ የሚጠብቁ")}</p>
        </div>

        <div className="card p-4">
          <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-tile text-primary">
            <CalendarDays className="h-4 w-4" />
          </span>
          <p className="text-2xl font-bold font-serif">{computed.confirmed}</p>
          <p className="text-xs text-ink/60">{t("Confirmed", "የተረጋገጡ")}</p>
        </div>

        <div className="card p-4">
          <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="h-4 w-4" />
          </span>
          <p className="text-2xl font-bold font-serif">{computed.completionRate}%</p>
          <p className="text-xs text-ink/60">
            {t("Completion Rate", "የማጠናቀቅ መጠን")} ({computed.completed})
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <section className="card min-w-0 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">
                {t(`Booking & Visit Activity (${computed.trend.length} Days)`, `የቀጠሮ እና የጉብኝት እንቅስቃሴ (${computed.trend.length} ቀናት)`)}
              </h2>
              <p className="text-xs text-ink/55">
                {t("Daily bookings placed vs. scheduled appointments", "በየቀኑ የተመዘገቡ እና ለዕለቱ የታቀዱ ቀጠሮዎች")}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-ink/70">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
                {t("Booked", "የተመዘገበ")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-accent" />
                {t("Scheduled", "የታቀደ")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-success" />
                {t("Completed", "የተጠናቀቀ")}
              </span>
            </div>
          </div>

          <div
            style={{ gridTemplateColumns: `repeat(${computed.trend.length}, minmax(0, 1fr))` }}
            className="grid gap-1 sm:gap-1.5 items-end h-40 pt-3"
          >
            {computed.trend.map((d) => {
              const bH = Math.round((d.booked / maxTrend) * 100)
              const sH = Math.round((d.scheduled / maxTrend) * 100)
              const cH = Math.round((d.completed / maxTrend) * 100)
              const isToday = d.day === today
              return (
                <div key={d.day} className="flex flex-col items-center gap-1.5 h-full justify-end min-w-0">
                  <div className="flex items-end gap-px sm:gap-0.5 w-full justify-center flex-1">
                    <div
                      title={`${d.day}: ${d.booked} booked`}
                      style={{ height: `${Math.max(bH, d.booked > 0 ? 10 : 3)}%` }}
                      className={`w-1 sm:w-2 rounded-t ${d.booked > 0 ? "bg-primary" : "bg-tile"}`}
                    />
                    <div
                      title={`${d.day}: ${d.scheduled} scheduled`}
                      style={{ height: `${Math.max(sH, d.scheduled > 0 ? 10 : 3)}%` }}
                      className={`w-1 sm:w-2 rounded-t ${d.scheduled > 0 ? "bg-accent" : "bg-tile"}`}
                    />
                    <div
                      title={`${d.day}: ${d.completed} completed`}
                      style={{ height: `${Math.max(cH, d.completed > 0 ? 10 : 3)}%` }}
                      className={`w-1 sm:w-2 rounded-t ${d.completed > 0 ? "bg-success" : "bg-tile"}`}
                    />
                  </div>
                  <span className={`text-[9px] sm:text-[10px] truncate ${isToday ? "font-bold text-primary" : "text-ink/50"}`}>
                    {isToday ? t("Today", "ዛሬ") : d.day.slice(8)}
                  </span>
                </div>
              )
            })}
          </div>
        </section>

        <section className="card min-w-0 p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-bold">{t("Appointment Status Mix", "የቀጠሮዎች ሁኔታ ስብጥር")}</h2>
            <p className="text-xs text-ink/55">{t("Share across selected timeframe", "በተመረጠው ጊዜ ውስጥ ያለው ስርጭት")}</p>
          </div>
          <div className="flex items-center gap-5">
            <div className="relative h-28 w-28 shrink-0">
              <svg viewBox="0 0 112 112" className="h-28 w-28 -rotate-90">
                <circle cx="56" cy="56" r={radius} fill="none" stroke="var(--color-tile)" strokeWidth="14" />
                {donutArcs.map((arc) => (
                  <circle
                    key={arc.key}
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke={arc.stroke}
                    strokeWidth="14"
                    strokeDasharray={`${arc.len} ${circumference}`}
                    strokeDashoffset={-arc.offset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold font-serif">{totalStatus}</span>
                <span className="text-[10px] text-ink/55">{t("Total", "ጠቅላላ")}</span>
              </div>
            </div>
            <div className="flex-1 space-y-2 text-xs">
              {donutSegments.map((s) => {
                const pct = totalStatus > 0 ? Math.round((s.count / totalStatus) * 100) : 0
                return (
                  <div key={s.key} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-ink/80">
                      <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
                      {s.label}
                    </span>
                    <span className="font-semibold">
                      {s.count} <span className="text-ink/50">({pct}%)</span>
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card min-w-0 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">{t("Demand by Specialty", "በስፔሻሊቲ የቀጠሮ ብዛት")}</h2>
              <p className="text-xs text-ink/55">{t("Appointments and revenue per department", "በእያንዳንዱ ክፍል ያሉ ቀጠሮዎች እና ገቢ")}</p>
            </div>
          </div>
          {computed.bySpecialty.length === 0 ? (
            <p className="text-sm text-ink/60 py-6 text-center">{t("No data in selected range.", "በዚህ ጊዜ ውስጥ መረጃ የለም።")}</p>
          ) : (
            <div className="space-y-3">
              {computed.bySpecialty.slice(0, 7).map((row) => {
                const pct = Math.round((row.total / maxSpec) * 100)
                return (
                  <div key={row.specialty} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between text-xs gap-x-2 gap-y-0.5">
                      <span className="font-semibold truncate">{specialtyLabel(row.specialty, lang)}</span>
                      <span className="text-ink/65">
                        {row.total} {t("appts", "ቀጠሮ")} · {row.completed} {t("done", "ተጠናቀቀ")}
                        {row.revenue > 0 ? ` · ${row.revenue.toLocaleString()} ETB` : ""}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-tile">
                      <div style={{ width: `${Math.max(pct, 4)}%` }} className="h-full rounded-full bg-primary" />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="card min-w-0 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">{t("Daily Revenue & New Patients", "የዕለት ገቢ እና አዲስ ታካሚዎች")}</h2>
              <p className="text-xs text-ink/55">{t("Collected payments (ETB) over recent days", "ባለፉት ቀናት የተሰበሰበ ክፍያ (ብር)")}</p>
            </div>
            <Link href="/admin/finance" className="text-xs font-semibold text-primary hover:underline">
              {t("Open Finance", "ፋይናንስ ክፈት")}
            </Link>
          </div>
          <div
            style={{ gridTemplateColumns: `repeat(${computed.trend.length}, minmax(0, 1fr))` }}
            className="grid gap-1 sm:gap-1.5 items-end h-36 pt-2"
          >
            {computed.trend.map((d) => {
              const rH = Math.round((d.revenue / maxRev) * 100)
              const isToday = d.day === today
              return (
                <div key={d.day} className="flex flex-col items-center gap-1.5 h-full justify-end min-w-0">
                  <div className="w-full flex items-end justify-center flex-1">
                    <div
                      title={`${d.day}: ${d.revenue.toLocaleString()} ETB, ${d.newPatients} new patients`}
                      style={{ height: `${Math.max(rH, d.revenue > 0 ? 12 : 4)}%` }}
                      className={`w-2 sm:w-3 rounded-t ${d.revenue > 0 ? "bg-success" : "bg-tile"}`}
                    />
                  </div>
                  <span className={`text-[9px] sm:text-[10px] truncate ${isToday ? "font-bold text-primary" : "text-ink/50"}`}>
                    {isToday ? t("Today", "ዛሬ") : d.day.slice(8)}
                  </span>
                </div>
              )
            })}
          </div>
          <div className="flex items-center justify-between rounded-xl bg-tile px-3.5 py-2.5 text-xs">
            <span className="text-ink/70">{t("New patients registered in window", "በዚህ ጊዜ የተመዘገቡ አዲስ ታካሚዎች")}</span>
            <span className="font-bold text-primary">+{computed.newPatientsInRange}</span>
          </div>
        </section>
      </div>

      <section className="card min-w-0 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-success" />
            </span>
            <h2 className="text-base font-bold">{t("Recent Booked Appointments (Live)", "የቅርብ ጊዜ ቀጠሮዎች (ቀጥታ)")}</h2>
          </div>
          <Link href="/admin/live-feed" className="text-xs font-semibold text-primary hover:underline shrink-0">
            {t("Open Live Feed & Filters", "ቀጥታ ዝርዝር ክፈት")}
          </Link>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", t("All Recent", "ሁሉም")],
              ["booked_today", t("Booked Today", "ዛሬ የተያዙ")],
              ["visits_today", t("Visits Today", "የዛሬ ቀጠሮ")],
              ["pending", t("Pending", "በመጠባበቅ ላይ")],
              ["confirmed", t("Confirmed", "የተረጋገጡ")],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setRecentFilter(id)}
              aria-pressed={recentFilter === id}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                recentFilter === id ? "bg-primary" : "bg-tile text-ink/70 hover:bg-border"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(() => {
          const filteredRecent = computed.apptsInSpec
            .filter((a) => {
              if (recentFilter === "booked_today") return appointmentDayISO(a.created_at) === today
              if (recentFilter === "visits_today") return appointmentDayISO(a.scheduled_at) === today
              if (recentFilter === "pending") return a.status === "pending"
              if (recentFilter === "confirmed") return a.status === "confirmed"
              return true
            })
            .slice(0, 6)

          if (filteredRecent.length === 0) {
            return (
              <p className="text-sm text-ink/60 py-4 text-center">
                {recentFilter === "all"
                  ? t("No appointments yet.", "እስካሁን ቀጠሮ የለም።")
                  : t("No appointments match this filter.", "ከዚህ ማጣሪያ ጋር የሚዛመድ ቀጠሮ የለም።")}
              </p>
            )
          }

          return (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredRecent.map((appt) => (
                <div key={appt.id} className="min-w-0 rounded-2xl border border-border/70 bg-surface p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold min-w-0 break-words">
                        {appt.patientName} <span className="font-normal text-ink/55">{t("with", "ከ")}</span>{" "}
                        {doctorLabel(appt.doctorName, lang)}
                      </p>
                      <p className="text-xs font-medium text-primary">
                        <Specialty name={appt.specialty} />
                      </p>
                    </div>
                    <div className="shrink-0">
                      <StatusBadge status={appt.status} />
                    </div>
                  </div>
                  <AppointmentTimestamps scheduledAt={appt.scheduled_at} createdAt={appt.created_at} />
                </div>
              ))}
            </div>
          )
        })()}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex rounded-full bg-tile p-1 self-start">
            {(
              [
                ["doctors", t("Doctors", "ሐኪሞች"), filteredDoctors.length],
                ["patients", t("Patients", "ታካሚዎች"), filteredPatients.length],
              ] as const
            ).map(([id, label, count]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDirectoryTab(id)}
                aria-pressed={directoryTab === id}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                  directoryTab === id ? "bg-primary" : "text-ink/70 hover:text-ink"
                }`}
              >
                {label} <span className="opacity-75">{count}</span>
              </button>
            ))}
          </div>

          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search doctors or patients...", "ሐኪም ወይም ታካሚ ይፈልጉ...")}
              className="w-full rounded-full border border-border bg-surface py-2 pl-10 pr-4 text-sm text-ink focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {directoryTab === "doctors" ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDoctors.map((doc) => (
              <div key={doc.id} className="card min-w-0 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile">
                      <Stethoscope className="h-5 w-5 text-primary" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{doctorLabel(doc.name, lang)}</p>
                      <p className="text-xs font-medium text-primary truncate">
                        <Specialty name={doc.specialty} />
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
                    {doc.revenue.toLocaleString()} ETB
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-tile p-2 text-center text-[11px]">
                  <div>
                    <p className="font-bold text-sm">{doc.total}</p>
                    <p className="text-ink/55">{t("Total", "ጠቅላላ")}</p>
                  </div>
                  <div>
                    <p className="font-bold text-sm text-accent-dark">{doc.pending}</p>
                    <p className="text-ink/55">{t("Pending", "በመጠባበቅ")}</p>
                  </div>
                  <div>
                    <p className="font-bold text-sm text-success">{doc.confirmed}</p>
                    <p className="text-ink/55">{t("Upcoming", "የሚመጡ")}</p>
                  </div>
                  <div>
                    <p className="font-bold text-sm text-primary">{doc.completed}</p>
                    <p className="text-ink/55">{t("Done", "ተጠናቀቀ")}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPatients.map((p) => (
              <div key={p.id} className="card min-w-0 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile">
                    <Users className="h-5 w-5 text-primary" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{p.name}</p>
                    <p className="text-xs text-ink/60 truncate">{p.phone || t("No phone", "ስልክ የለም")}</p>
                    <p className="text-[11px] text-ink/50">
                      {t("Joined:", "የተመዘገበበት፦")} {formatDay(p.joinedAt, lang)}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-bold">{p.total} {t("appts", "ቀጠሮ")}</p>
                  <p className="text-[11px] text-success font-medium">{p.spent.toLocaleString()} ETB</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
