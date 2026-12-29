"use client"
import { useCallback, useEffect, useMemo, useState } from "react"
import { Phone, RefreshCw, Stethoscope, User } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useRequireRole } from "@/lib/useRequireRole"
import { useLang } from "@/lib/useLang"
import LoadingSpinner from "@/components/LoadingSpinner"
import { AppointmentTimestamps, StatusBadge, type StatusFilter } from "@/components/AppointmentUI"
import AppointmentFilters from "@/components/AppointmentFilters"
import AppointmentsCalendar from "@/components/AppointmentsCalendar"
import { Specialty } from "@/components/T"
import {
  appointmentDayISO,
  rangeForPreset,
  sortAppointments,
  type AppointmentDateField,
  type AppointmentDatePreset,
  type AppointmentSortMode,
} from "@/lib/appointments"
import { fetchAdminHospitalData, type AdminHospitalData } from "@/lib/adminData"
import { doctorLabel } from "@/lib/doctorName"
import { specialtyLabel } from "@/lib/specialties"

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
  const [dateField, setDateField] = useState<AppointmentDateField>("scheduled_at")
  const [preset, setPreset] = useState<AppointmentDatePreset>("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [sortMode, setSortMode] = useState<AppointmentSortMode>("newest_booked")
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

  function applyPreset(next: AppointmentDatePreset) {
    setPreset(next)
    setCalendarDay("")
    const range = rangeForPreset(next, dateField)
    setDateField(range.dateField)
    setFromDate(range.fromDate)
    setToDate(range.toDate)
    if (next === "booked_today") setSortMode("newest_booked")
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
          (a.patientPhone ?? "").toLowerCase().includes(q) ||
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
      ? statusFiltered.filter(
          (a) => appointmentDayISO(dateField === "created_at" ? a.created_at : a.scheduled_at) === calendarDay
        )
      : statusFiltered
    return sortAppointments(dayFiltered, sortMode)
  }, [statusFiltered, calendarDay, dateField, sortMode])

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
    setPreset("all")
    setFromDate("")
    setToDate("")
    setCalendarDay("")
    setSortMode("newest_booked")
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
            {t(
              "Real-time stream of all booked appointments with clear visit vs. booked times and full filters.",
              "ሁሉንም የተያዙ ቀጠሮዎች ከቀጠሮ እና ከተመዘገበበት ሰዓት ጋር በቀጥታ ይከታተሉ እና ያጣሩ።"
            )}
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

      <AppointmentFilters
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Search patient, doctor, reason...", "ታካሚ፣ ሐኪም ወይም ምክንያት...")}
        dateField={dateField}
        onDateFieldChange={(next) => {
          setDateField(next)
          setCalendarDay("")
        }}
        preset={preset}
        onSelectPreset={applyPreset}
        fromDate={fromDate}
        toDate={toDate}
        onFromDateChange={(val) => {
          setPreset("custom")
          setFromDate(val)
          setCalendarDay("")
        }}
        onToDateChange={(val) => {
          setPreset("custom")
          setToDate(val)
          setCalendarDay("")
        }}
        sortMode={sortMode}
        onSortModeChange={setSortMode}
        statusItems={baseFiltered}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        view={view}
        onViewChange={(next) => {
          setView(next)
          if (next === "list") setCalendarDay("")
        }}
        extraControls={
          <>
            <select
              aria-label={t("Filter by doctor", "በሐኪም አጣራ")}
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              className="min-w-0 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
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
              className="min-w-0 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
            >
              <option value="all">{t("All Specialties", "ሁሉም ስፔሻሊቲዎች")}</option>
              {data.specialties.map((s) => (
                <option key={s} value={s}>
                  {specialtyLabel(s, lang)}
                </option>
              ))}
            </select>
          </>
        }
        totalCount={data.appointments.length}
        visibleCount={visible.length}
        hasActiveFilters={hasActiveFilters}
        onClear={clearFilters}
      />

      <div className={view === "calendar" ? "grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start" : ""}>
        {view === "calendar" && (
          <div className="lg:sticky lg:top-6">
            <AppointmentsCalendar
              items={statusFiltered}
              selectedDay={calendarDay}
              onSelectDay={setCalendarDay}
              dateMode={dateField === "created_at" ? "created" : "scheduled"}
            />
          </div>
        )}

        <div className="space-y-3">
          {visible.map((appt) => (
            <article
              key={appt.id}
              className={`card border-l-4 ${BORDER_BY_STATUS[appt.status] ?? "border-l-primary"} p-4 sm:p-5 space-y-3`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="grid flex-1 gap-2.5 sm:grid-cols-2 min-w-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tile">
                      <User className="h-4 w-4 text-primary" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] text-ink/50">{t("Patient", "ታካሚ")}</p>
                      <p className="font-semibold text-sm truncate">{appt.patientName}</p>
                      {appt.patientPhone && (
                        <p className="text-[11px] text-ink/55 inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {appt.patientPhone}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tile">
                      <Stethoscope className="h-4 w-4 text-primary" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] text-ink/50">{t("Doctor", "ሐኪም")}</p>
                      <p className="font-semibold text-sm truncate">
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
                <StatusBadge status={appt.status} />
              </div>

              <AppointmentTimestamps scheduledAt={appt.scheduled_at} createdAt={appt.created_at} />

              {appt.reason && (
                <p className="rounded-xl bg-tile px-3 py-2 text-xs text-ink/80">
                  <span className="font-semibold">{t("Reason:", "ምክንያት፦")}</span> {appt.reason}
                </p>
              )}
            </article>
          ))}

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
