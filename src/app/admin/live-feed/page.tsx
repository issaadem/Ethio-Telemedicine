"use client"
import { useCallback, useEffect, useMemo, useState } from "react"
import { CalendarDays, List, RefreshCw, Search, Stethoscope, User } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useRequireRole } from "@/lib/useRequireRole"
import { useLang } from "@/lib/useLang"
import LoadingSpinner from "@/components/LoadingSpinner"
import { FilterTabs, StatusBadge, type StatusFilter } from "@/components/AppointmentUI"
import AppointmentsCalendar from "@/components/AppointmentsCalendar"
import { Specialty } from "@/components/T"
import { appointmentDayISO, relativeDayBadge } from "@/lib/appointments"
import { fetchAdminHospitalData, type AdminHospitalData } from "@/lib/adminData"
import { doctorLabel } from "@/lib/doctorName"
import { addDaysISO, formatDay, formatSlot, todayInAddis } from "@/lib/ethioDate"
import { timeLabels } from "@/lib/slotTime"
import { specialtyLabel } from "@/lib/specialties"

type DateField = "scheduled_at" | "created_at"
type DatePreset = "all" | "today" | "tomorrow" | "last7" | "next7" | "month" | "custom"
type SortMode = "newest_booked" | "soonest_appt" | "latest_appt"

const BORDER_BY_STATUS: Record<string, string> = {
  pending: "border-l-accent",
  confirmed: "border-l-success",
  completed: "border-l-primary/50",
  cancelled: "border-l-danger",
}

export default function AdminLiveFeedPage() {
  const allowed = useRequireRole(["admin"])
  const { lang, t } = useLang()
  const [data, setData] = useState<AdminHospitalData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<string>("")
  const [error, setError] = useState("")

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [doctorFilter, setDoctorFilter] = useState("all")
  const [specialtyFilter, setSpecialtyFilter] = useState("all")
  const [dateField, setDateField] = useState<DateField>("scheduled_at")
  const [preset, setPreset] = useState<DatePreset>("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [sortMode, setSortMode] = useState<SortMode>("newest_booked")
  const [view, setView] = useState<"list" | "calendar">("list")
  const [calendarDay, setCalendarDay] = useState("")

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true)
    const res = await fetchAdminHospitalData()
    if (res.error) {
      setError(res.error)
    } else if (res.data) {
      setData(res.data)
      setError("")
      setLastUpdated(new Date().toLocaleTimeString())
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
      .channel("admin-live-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, () => {
        void load(true)
      })
      .subscribe()

    return () => {
      window.clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [allowed, load])

  const today = todayInAddis()

  function applyPreset(next: DatePreset) {
    setPreset(next)
    setCalendarDay("")
    if (next === "all") {
      setFromDate("")
      setToDate("")
    } else if (next === "today") {
      setFromDate(today)
      setToDate(today)
    } else if (next === "tomorrow") {
      const tmr = addDaysISO(today, 1)
      setFromDate(tmr)
      setToDate(tmr)
    } else if (next === "last7") {
      setFromDate(addDaysISO(today, -6))
      setToDate(today)
    } else if (next === "next7") {
      setFromDate(today)
      setToDate(addDaysISO(today, 6))
    } else if (next === "month") {
      setFromDate(`${today.slice(0, 7)}-01`)
      setToDate(addDaysISO(today, 30))
    }
  }

  const baseFiltered = useMemo(() => {
    if (!data) return []
    const q = search.trim().toLowerCase()
    return data.appointments.filter((a) => {
      if (doctorFilter !== "all" && a.doctor_id !== doctorFilter) return false
      if (specialtyFilter !== "all" && a.specialty !== specialtyFilter) return false

      const day = appointmentDayISO(dateField === "created_at" ? a.created_at : a.scheduled_at)
      if (fromDate && day < fromDate) return false
      if (toDate && day > toDate) return false

      if (q) {
        const hit =
          a.patientName.toLowerCase().includes(q) ||
          a.doctorName.toLowerCase().includes(q) ||
          a.specialty.toLowerCase().includes(q) ||
          (a.reason ?? "").toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [data, search, doctorFilter, specialtyFilter, dateField, fromDate, toDate])

  const statusFiltered = useMemo(() => {
    return statusFilter === "all" ? baseFiltered : baseFiltered.filter((a) => a.status === statusFilter)
  }, [baseFiltered, statusFilter])

  const visible = useMemo(() => {
    const dayFiltered = calendarDay
      ? statusFiltered.filter((a) => appointmentDayISO(a.scheduled_at) === calendarDay)
      : statusFiltered
    const copy = [...dayFiltered]
    if (sortMode === "newest_booked") {
      copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    } else if (sortMode === "soonest_appt") {
      copy.sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
    } else {
      copy.sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime())
    }
    return copy
  }, [statusFiltered, calendarDay, sortMode])

  if (!allowed) return <LoadingSpinner label={t("Checking access...", "ፈቃድ እየተረጋገጠ ነው...")} />
  if (loading) return <LoadingSpinner label={t("Loading live appointments...", "ቀጠሮዎችን በቀጥታ በመጫን ላይ...")} />
  if (error || !data) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error || t("Could not load live feed.", "ቀጥታ ዝርዝሩን መጫን አልተቻለም።")}
        </p>
      </div>
    )
  }

  function clearFilters() {
    setSearch("")
    setStatusFilter("all")
    setDoctorFilter("all")
    setSpecialtyFilter("all")
    setDateField("scheduled_at")
    applyPreset("all")
  }

  const hasActiveFilters =
    search !== "" ||
    statusFilter !== "all" ||
    doctorFilter !== "all" ||
    specialtyFilter !== "all" ||
    fromDate !== "" ||
    toDate !== "" ||
    calendarDay !== ""

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl md:text-3xl font-bold">{t("Live Bookings Feed", "የቀጠሮዎች ቀጥታ ዝርዝር")}</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-xs font-bold text-success">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-success" />
              </span>
              {t("LIVE", "ቀጥታ")}
            </span>
          </div>
          <p className="text-sm text-ink/60 mt-1">
            {t("Real-time stream of all booked appointments with date, doctor, specialty, and status filters.", "ሁሉንም የተያዙ ቀጠሮዎች በቀን፣ በሐኪም፣ በስፔሻሊቲ እና በሁኔታ በቀጥታ ይከታተሉ።")}
            {lastUpdated && <span className="ml-2 text-xs text-ink/45">({t("Updated", "የተዘመነው")} {lastUpdated})</span>}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load(true)}
          disabled={refreshing}
          className="btn-animated inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold hover:border-primary"
        >
          <RefreshCw className={`h-4 w-4 text-primary ${refreshing ? "animate-spin" : ""}`} />
          {t("Refresh", "አድስ")}
        </button>
      </div>

      <section className="card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-ink/60">{t("Date type:", "የቀን አይነት፦")}</span>
            <div className="inline-flex rounded-full bg-tile p-1">
              <button
                type="button"
                onClick={() => setDateField("scheduled_at")}
                aria-pressed={dateField === "scheduled_at"}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  dateField === "scheduled_at" ? "bg-primary" : "text-ink/70 hover:text-ink"
                }`}
              >
                {t("Appointment Date", "የቀጠሮ ቀን")}
              </button>
              <button
                type="button"
                onClick={() => setDateField("created_at")}
                aria-pressed={dateField === "created_at"}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  dateField === "created_at" ? "bg-primary" : "text-ink/70 hover:text-ink"
                }`}
              >
                {t("Booked Date", "የተመዘገበበት ቀን")}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", t("All Dates", "ሁሉም")],
                ["today", t("Today", "ዛሬ")],
                ["tomorrow", t("Tomorrow", "ነገ")],
                ["last7", t("Last 7D", "ያለፉት 7 ቀን")],
                ["next7", t("Next 7D", "ቀጣይ 7 ቀን")],
                ["month", t("This Month", "ይህ ወር")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => applyPreset(id)}
                aria-pressed={preset === id}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  preset === id ? "bg-primary" : "bg-tile text-ink/70 hover:bg-border"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search patient, doctor, reason...", "ታካሚ፣ ሐኪም ወይም ምክንያት...")}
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <FilterTabs items={baseFiltered} value={statusFilter} onChange={setStatusFilter} />

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t("Sort appointments", "ቅደም ተከተል")}
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink focus:border-primary focus:outline-none"
            >
              <option value="newest_booked">{t("Newest Booked First", "መጀመሪያ አዲስ የተመዘገቡ")}</option>
              <option value="soonest_appt">{t("Earliest Scheduled First", "ቀድሞ የታቀዱ")}</option>
              <option value="latest_appt">{t("Latest Scheduled First", "ዘግይቶ የታቀዱ")}</option>
            </select>

            <div className="inline-flex rounded-full bg-tile p-1">
              <button
                type="button"
                onClick={() => {
                  setView("list")
                  setCalendarDay("")
                }}
                aria-pressed={view === "list"}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  view === "list" ? "bg-primary" : "text-ink/70 hover:text-ink"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                {t("List", "ዝርዝር")}
              </button>
              <button
                type="button"
                onClick={() => setView("calendar")}
                aria-pressed={view === "calendar"}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  view === "calendar" ? "bg-primary" : "text-ink/70 hover:text-ink"
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                {t("Calendar", "ካሌንደር")}
              </button>
            </div>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between text-xs text-ink/60 border-t border-border/60 pt-2.5">
            <span>
              {t("Showing", "እየታየ ያለው")} <strong>{visible.length}</strong> {t("of", "ከ")} {data.appointments.length}{" "}
              {t("appointments", "ቀጠሮዎች")}
            </span>
            <button type="button" onClick={clearFilters} className="font-semibold text-primary hover:underline">
              {t("Clear all filters", "ሁሉንም ማጣሪያ አጽዳ")}
            </button>
          </div>
        )}
      </section>

      <div className={view === "calendar" ? "grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start" : ""}>
        {view === "calendar" && (
          <div className="lg:sticky lg:top-6">
            <AppointmentsCalendar items={statusFiltered} selectedDay={calendarDay} onSelectDay={setCalendarDay} />
          </div>
        )}

        <div className="space-y-3">
          {visible.map((appt) => {
            const time = timeLabels(appt.scheduled_at, lang)
            const rel = relativeDayBadge(appt.scheduled_at, lang)
            return (
              <article
                key={appt.id}
                className={`card border-l-4 ${BORDER_BY_STATUS[appt.status] ?? "border-l-primary"} p-4 sm:p-5 space-y-2.5`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">{formatDay(appt.scheduled_at, lang)}</span>
                      {rel && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            rel.tone === "today"
                              ? "bg-accent/20 text-accent-dark"
                              : rel.tone === "tomorrow"
                                ? "bg-primary/15 text-primary"
                                : "bg-tile text-ink/60"
                          }`}
                        >
                          {rel.label}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-primary">
                      {time.primary}
                      {time.secondary && <span className="font-normal text-ink/55"> ({time.secondary})</span>}
                    </p>
                  </div>
                  <StatusBadge status={appt.status} />
                </div>

                <div className="grid gap-2 sm:grid-cols-2 border-t border-border/60 pt-2.5 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tile">
                      <User className="h-4 w-4 text-primary" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] text-ink/50">{t("Patient", "ታካሚ")}</p>
                      <p className="font-semibold truncate">{appt.patientName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tile">
                      <Stethoscope className="h-4 w-4 text-primary" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] text-ink/50">{t("Doctor", "ሐኪም")}</p>
                      <p className="font-semibold truncate">
                        {doctorLabel(appt.doctorName, lang)}
                        {appt.specialty && (
                          <span className="text-xs font-normal text-primary">
                            {" "}
                            · <Specialty name={appt.specialty} />
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                {appt.reason && (
                  <p className="rounded-xl bg-tile px-3 py-2 text-xs text-ink/80">
                    <span className="font-semibold">{t("Reason:", "ምክንያት፦")}</span> {appt.reason}
                  </p>
                )}

                <p className="text-[11px] text-ink/50">
                  {t("Booked on:", "የተመዘገበበት ቀን፦")} {formatSlot(appt.created_at, lang)}
                </p>
              </article>
            )
          })}

          {visible.length === 0 && (
            <div className="card p-8 text-center space-y-2">
              <p className="text-sm text-ink/60">
                {t("No appointments match the selected filters.", "ከተመረጡት ማጣሪያዎች ጋር የሚዛመድ ቀጠሮ የለም።")}
              </p>
              {hasActiveFilters && (
                <button type="button" onClick={clearFilters} className="text-sm font-semibold text-primary hover:underline">
                  {t("Reset filters", "ማጣሪያዎችን ዳግም አስጀምር")}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
