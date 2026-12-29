"use client"
import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FilePlus2,
  Loader2,
  Phone,
  User,
  X,
} from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useRequireRole } from "@/lib/useRequireRole"
import { useLang } from "@/lib/useLang"
import LoadingSpinner from "@/components/LoadingSpinner"
import { AppointmentTimestamps, JoinCallLink, StatusBadge, type StatusFilter } from "@/components/AppointmentUI"
import AppointmentFilters from "@/components/AppointmentFilters"
import AppointmentsCalendar from "@/components/AppointmentsCalendar"
import {
  appointmentDayISO,
  isUpcoming,
  rangeForPreset,
  sortAppointments,
  type AppointmentDateField,
  type AppointmentDatePreset,
  type AppointmentSortMode,
} from "@/lib/appointments"
import { DOCTOR_PATIENT_PROFILE_RLS_SQL } from "@/lib/doctorProfileRlsSql"
import { todayInAddis } from "@/lib/ethioDate"

interface Appointment {
  id: string
  scheduled_at: string
  created_at: string
  status: string
  patient_id: string
  profiles: { full_name: string; phone?: string | null } | null
  reason: string | null
}

const BORDER_BY_STATUS: Record<string, string> = {
  pending: "border-l-accent",
  confirmed: "border-l-success",
  completed: "border-l-primary/50",
  cancelled: "border-l-danger",
}

export default function DoctorAppointmentsPage() {
  const allowed = useRequireRole(["doctor"])
  const { t } = useLang()
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [prescribedIds, setPrescribedIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [actionError, setActionError] = useState("")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [copiedSql, setCopiedSql] = useState(false)

  const [filter, setFilter] = useState<StatusFilter>("all")
  const [search, setSearch] = useState("")
  const [dateField, setDateField] = useState<AppointmentDateField>("scheduled_at")
  const [preset, setPreset] = useState<AppointmentDatePreset>("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [sortMode, setSortMode] = useState<AppointmentSortMode>("upcoming_first")
  const [view, setView] = useState<"list" | "calendar">("list")
  const [selectedDay, setSelectedDay] = useState("")

  useEffect(() => {
    if (!allowed) return
    let active = true
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        if (active) {
          setError(t("You must be logged in as a doctor to view this page.", "ይህን ገጽ ለማየት እንደ ሐኪም መግባት አለብዎት።"))
          setLoading(false)
        }
        return
      }
      const [apptRes, rxRes] = await Promise.all([
        supabase
          .from("appointments")
          .select(`id, scheduled_at, created_at, status, patient_id, reason, profiles ( full_name, phone )`)
          .eq("doctor_id", user.id)
          .order("scheduled_at", { ascending: true }),
        supabase.from("prescriptions").select("appointment_id").eq("doctor_id", user.id),
      ])
      if (!active) return
      if (apptRes.error) {
        setError(apptRes.error.message)
      } else {
        setAppointments((apptRes.data as unknown as Appointment[]) || [])
        const rxRows = (rxRes.data as { appointment_id: string }[] | null) ?? []
        setPrescribedIds(new Set(rxRows.map((r) => r.appointment_id)))
      }
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [allowed, t])

  async function updateStatus(appointmentId: string, status: string) {
    setBusyId(appointmentId)
    setActionError("")
    const { data, error: err } = await supabase
      .from("appointments")
      .update({ status })
      .eq("id", appointmentId)
      .select("id")
    setBusyId(null)
    if (err || !data || data.length === 0) {
      setActionError(err?.message || t("Could not update appointment.", "ቀጠሮውን ማዘመን አልተቻለም።"))
      return
    }
    setAppointments((list) => list.map((a) => (a.id === appointmentId ? { ...a, status } : a)))
  }

  async function copySql() {
    try {
      await navigator.clipboard.writeText(DOCTOR_PATIENT_PROFILE_RLS_SQL)
      setCopiedSql(true)
      window.setTimeout(() => setCopiedSql(false), 2500)
    } catch {
      return
    }
  }

  const today = todayInAddis()

  const counts = useMemo(() => {
    let pending = 0
    let todayCount = 0
    let confirmedUpcoming = 0
    let bookedToday = 0
    for (const a of appointments) {
      const day = appointmentDayISO(a.scheduled_at)
      if (a.status === "pending" && isUpcoming(a.scheduled_at)) pending++
      if (day === today && (a.status === "pending" || a.status === "confirmed")) todayCount++
      if (a.status === "confirmed" && isUpcoming(a.scheduled_at)) confirmedUpcoming++
      if (appointmentDayISO(a.created_at) === today) bookedToday++
    }
    return { pending, todayCount, confirmedUpcoming, bookedToday }
  }, [appointments, today])

  const filteredBase = useMemo(() => {
    const q = search.trim().toLowerCase()
    return appointments.filter((a) => {
      const targetIso = dateField === "created_at" ? a.created_at : a.scheduled_at
      const day = appointmentDayISO(targetIso)
      if (fromDate && day < fromDate) return false
      if (toDate && day > toDate) return false
      if (q) {
        const name = (a.profiles?.full_name ?? "").toLowerCase()
        const phone = (a.profiles?.phone ?? "").toLowerCase()
        const reason = (a.reason ?? "").toLowerCase()
        if (!name.includes(q) && !phone.includes(q) && !reason.includes(q)) return false
      }
      return true
    })
  }, [appointments, search, dateField, fromDate, toDate])

  const byStatus = useMemo(
    () => (filter === "all" ? filteredBase : filteredBase.filter((a) => a.status === filter)),
    [filteredBase, filter]
  )

  const visible = useMemo(() => {
    const dayFiltered = selectedDay
      ? byStatus.filter(
          (a) => appointmentDayISO(dateField === "created_at" ? a.created_at : a.scheduled_at) === selectedDay
        )
      : byStatus
    return sortAppointments(dayFiltered, sortMode)
  }, [byStatus, selectedDay, dateField, sortMode])

  if (!allowed) return <LoadingSpinner label={t("Checking access...", "ፈቃድ እየተረጋገጠ ነው...")} />
  if (loading) return <LoadingSpinner label={t("Loading your appointments...", "ቀጠሮዎች እየተጫኑ ነው...")} />
  if (error) return <p className="max-w-5xl mx-auto px-4 py-8 text-danger">{error}</p>

  function handlePreset(next: AppointmentDatePreset) {
    setPreset(next)
    setSelectedDay("")
    const range = rangeForPreset(next, dateField)
    setDateField(range.dateField)
    setFromDate(range.fromDate)
    setToDate(range.toDate)
    if (next === "booked_today") setSortMode("newest_booked")
  }

  function clearFilters() {
    setSearch("")
    setFilter("all")
    setDateField("scheduled_at")
    setPreset("all")
    setFromDate("")
    setToDate("")
    setSortMode("upcoming_first")
    setSelectedDay("")
  }

  const hasActiveFilters =
    search !== "" || filter !== "all" || fromDate !== "" || toDate !== "" || selectedDay !== ""

  const missingPatientNames = appointments.length > 0 && appointments.some((a) => !a.profiles?.full_name)

  const pendingList = visible.filter((a) => a.status === "pending" && isUpcoming(a.scheduled_at))
  const confirmedList = visible.filter((a) => a.status === "confirmed" && isUpcoming(a.scheduled_at))
  const historyList = visible.filter(
    (a) =>
      a.status === "completed" ||
      a.status === "cancelled" ||
      (!isUpcoming(a.scheduled_at) && (a.status === "pending" || a.status === "confirmed"))
  )

  function renderCard(appt: Appointment) {
    const isBusy = busyId === appt.id
    const hasRx = prescribedIds.has(appt.id)
    const patientName = appt.profiles?.full_name?.trim() || `${t("Patient", "ታካሚ")} #${appt.patient_id.slice(0, 6)}`
    const patientPhone = appt.profiles?.phone

    return (
      <article
        key={appt.id}
        className={`card border-l-4 ${BORDER_BY_STATUS[appt.status] ?? "border-l-primary"} p-4 sm:p-5 space-y-3.5`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile">
              <User className="h-5 w-5 text-primary" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold text-base text-ink truncate">{patientName}</p>
                {hasRx && (
                  <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
                    {t("Prescribed", "መድኃኒት ታዟል")}
                  </span>
                )}
              </div>
              <p className="text-xs text-ink/55 flex flex-wrap items-center gap-2">
                <span>{t("Patient", "ታካሚ")}</span>
                {patientPhone && (
                  <span className="inline-flex items-center gap-1 text-ink/65">
                    <Phone className="h-3 w-3" />
                    {patientPhone}
                  </span>
                )}
              </p>
            </div>
          </div>
          <StatusBadge status={appt.status} />
        </div>

        <AppointmentTimestamps
          scheduledAt={appt.scheduled_at}
          createdAt={appt.created_at}
          bookedTitle={{ en: "Booked On", am: "የተያዘበት ጊዜ" }}
        />

        {appt.reason && (
          <p className="rounded-xl bg-tile px-3 py-2 text-sm text-ink/80">
            <span className="font-semibold">{t("Patient note:", "የታካሚው ማስታወሻ፦")}</span> {appt.reason}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {appt.status === "pending" && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void updateStatus(appt.id, "confirmed")}
                className="btn-animated inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold hover:bg-primary-dark disabled:opacity-60"
              >
                {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {t("Confirm", "አረጋግጥ")}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void updateStatus(appt.id, "cancelled")}
                className="btn-animated inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold text-danger hover:bg-danger-soft disabled:opacity-60"
              >
                <X className="h-4 w-4" />
                {t("Decline", "ሰርዝ")}
              </button>
            </>
          )}
          {appt.status === "confirmed" && (
            <>
              <JoinCallLink appointmentId={appt.id} />
              <Link
                href={`/prescribe/${appt.id}?patientId=${appt.patient_id}`}
                className="btn-animated inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold hover:bg-accent-dark"
              >
                <FilePlus2 className="h-4 w-4" />
                {t("Prescribe", "መድኃኒት እዘዝ")}
              </Link>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void updateStatus(appt.id, "completed")}
                className="btn-animated inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink hover:border-primary disabled:opacity-60"
              >
                {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4 text-success" />}
                {t("Mark Completed", "ተጠናቅቋል")}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void updateStatus(appt.id, "cancelled")}
                className="btn-animated inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-2 text-sm font-medium text-danger hover:bg-danger-soft disabled:opacity-60"
              >
                {t("Cancel", "ሰርዝ")}
              </button>
            </>
          )}
          {appt.status === "completed" && !hasRx && (
            <Link
              href={`/prescribe/${appt.id}?patientId=${appt.patient_id}`}
              className="btn-animated inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold text-primary hover:border-primary"
            >
              <FilePlus2 className="h-4 w-4" />
              {t("Write Prescription", "መድኃኒት እዘዝ")}
            </Link>
          )}
        </div>
      </article>
    )
  }

  const showSections = !hasActiveFilters && sortMode === "upcoming_first"

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold">{t("Doctor Appointments", "የሐኪም ቀጠሮዎች")}</h1>
        <p className="text-sm text-ink/60 mt-1">
          {t(
            "See patient names, when each booking was placed, filter by visit or booked date, and manage calls.",
            "የታካሚዎችን ስም፣ እያንዳንዱ ቀጠሮ መቼ እንደተያዘ ይመልከቱ፣ በቀን ያጣሩ እና የቪዲዮ ጥሪዎችን ያስተዳድሩ።"
          )}
        </p>
      </div>

      {missingPatientNames && (
        <div className="card border-l-4 border-l-accent p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-peach/35">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-ink/85">
            <AlertTriangle className="h-4 w-4 text-accent-dark shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {t(
                  "Patient names require Supabase RLS migration 015_doctor_view_patient_profiles.sql",
                  "የታካሚዎችን ስም ለማሳየት Supabase SQL (015_doctor_view_patient_profiles.sql) መካሄድ አለበት"
                )}
              </p>
              <p className="text-xs text-ink/65 mt-0.5">
                {t(
                  "Run this SQL once in your Supabase SQL Editor so doctors can view names of patients who booked with them.",
                  "ሐኪሞች የታካሚዎቻቸውን ስም እንዲያዩ ይህን SQL በSupabase SQL Editor ውስጥ አንድ ጊዜ ያስኪዱ።"
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void copySql()}
            className="btn-animated inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold shrink-0"
          >
            {copiedSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedSql ? t("Copied SQL", "SQL ተቀድቷል") : t("Copy RLS SQL", "RLS SQL ቅዳ")}
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="card p-3 sm:p-4 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-peach text-accent-dark">
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xl sm:text-2xl font-bold font-serif">{counts.pending}</p>
            <p className="text-xs text-ink/60">{t("Needs confirmation", "ማረጋገጫ የሚጠብቁ")}</p>
          </div>
        </div>
        <div className="card p-3 sm:p-4 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile text-primary">
            <CalendarDays className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xl sm:text-2xl font-bold font-serif">{counts.todayCount}</p>
            <p className="text-xs text-ink/60">{t("Today's visits", "የዛሬ ቀጠሮዎች")}</p>
          </div>
        </div>
        <div className="card p-3 sm:p-4 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xl sm:text-2xl font-bold font-serif">{counts.confirmedUpcoming}</p>
            <p className="text-xs text-ink/60">{t("Confirmed upcoming", "የተረጋገጡ")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => handlePreset("booked_today")}
          className="card p-3 sm:p-4 flex items-center gap-3 text-left hover:border-primary transition-colors"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent-dark">
            <User className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xl sm:text-2xl font-bold font-serif">{counts.bookedToday}</p>
            <p className="text-xs text-ink/60">{t("Booked today", "ዛሬ የተያዙ")}</p>
          </div>
        </button>
      </div>

      {actionError && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {actionError}
        </p>
      )}

      <AppointmentFilters
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Search patient name, phone, or reason...", "የታካሚ ስም፣ ስልክ ወይም ምክንያት...")}
        dateField={dateField}
        onDateFieldChange={(next) => {
          setDateField(next)
          setSelectedDay("")
        }}
        preset={preset}
        onSelectPreset={handlePreset}
        fromDate={fromDate}
        toDate={toDate}
        onFromDateChange={(val) => {
          setPreset("custom")
          setFromDate(val)
          setSelectedDay("")
        }}
        onToDateChange={(val) => {
          setPreset("custom")
          setToDate(val)
          setSelectedDay("")
        }}
        sortMode={sortMode}
        onSortModeChange={setSortMode}
        statusItems={filteredBase}
        statusFilter={filter}
        onStatusFilterChange={setFilter}
        view={view}
        onViewChange={(next) => {
          setView(next)
          if (next === "list") setSelectedDay("")
        }}
        totalCount={appointments.length}
        visibleCount={visible.length}
        hasActiveFilters={hasActiveFilters}
        onClear={clearFilters}
      />

      <div className={view === "calendar" ? "grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start" : ""}>
        {view === "calendar" && (
          <div className="lg:sticky lg:top-6">
            <AppointmentsCalendar
              items={byStatus}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              dateMode={dateField === "created_at" ? "created" : "scheduled"}
            />
          </div>
        )}

        <div className="space-y-6">
          {visible.length === 0 ? (
            <div className="card p-8 text-center space-y-3">
              <p className="text-ink/60 text-sm">
                {selectedDay
                  ? t("No appointments on this date.", "በዚህ ቀን ቀጠሮ የለም።")
                  : hasActiveFilters
                    ? t("No appointments match your selected filters.", "ከተመረጡት ማጣሪያዎች ጋር የሚዛመድ ቀጠሮ የለም።")
                    : t("No appointments scheduled.", "ምንም ቀጠሮ የለም።")}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-sm font-semibold text-primary hover:underline"
                >
                  {t("Clear all filters", "ሁሉንም ማጣሪያ አጽዳ")}
                </button>
              )}
            </div>
          ) : showSections ? (
            <>
              {pendingList.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                    <h2 className="text-base font-bold">
                      {t("Needs Your Confirmation", "ማረጋገጫዎን የሚጠብቁ")} ({pendingList.length})
                    </h2>
                  </div>
                  <div className="space-y-3">{pendingList.map(renderCard)}</div>
                </section>
              )}

              {confirmedList.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-success" />
                    <h2 className="text-base font-bold">
                      {t("Confirmed & Upcoming", "የተረጋገጡና የሚመጡ")} ({confirmedList.length})
                    </h2>
                  </div>
                  <div className="space-y-3">{confirmedList.map(renderCard)}</div>
                </section>
              )}

              {historyList.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-ink/30" />
                    <h2 className="text-base font-bold text-ink/75">
                      {t("Past & Completed", "ያለፉና የተጠናቀቁ")} ({historyList.length})
                    </h2>
                  </div>
                  <div className="space-y-3">{historyList.map(renderCard)}</div>
                </section>
              )}
            </>
          ) : (
            <div className="space-y-3">{visible.map(renderCard)}</div>
          )}
        </div>
      </div>
    </div>
  )
}
