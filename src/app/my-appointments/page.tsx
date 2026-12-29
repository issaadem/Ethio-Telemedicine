"use client"
import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { CalendarDays, CheckCircle2, Clock, Plus, Stethoscope } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useRequireRole } from "@/lib/useRequireRole"
import { useLang } from "@/lib/useLang"
import LoadingSpinner from "@/components/LoadingSpinner"
import { AppointmentTimestamps, JoinCallLink, StatusBadge, type StatusFilter } from "@/components/AppointmentUI"
import AppointmentActions from "@/components/AppointmentActions"
import AppointmentFilters from "@/components/AppointmentFilters"
import AppointmentsCalendar from "@/components/AppointmentsCalendar"
import { Specialty } from "@/components/T"
import {
  appointmentDayISO,
  isUpcoming,
  rangeForPreset,
  sortAppointments,
  type AppointmentDateField,
  type AppointmentDatePreset,
  type AppointmentSortMode,
} from "@/lib/appointments"
import { doctorLabel } from "@/lib/doctorName"

interface Appointment {
  id: string
  scheduled_at: string
  created_at: string
  status: string
  reason: string | null
  doctor_id: string
  doctors: { profiles: { full_name: string } | null; specialties: { name: string } | null } | null
}

const BORDER_BY_STATUS: Record<string, string> = {
  pending: "border-l-accent",
  confirmed: "border-l-success",
  completed: "border-l-primary/50",
  cancelled: "border-l-danger",
}

export default function MyAppointmentsPage() {
  const allowed = useRequireRole(["patient"])
  const { lang, t } = useLang()
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<StatusFilter>("all")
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
        if (active) setLoading(false)
        return
      }
      const { data, error } = await supabase
        .from("appointments")
        .select(`id, scheduled_at, created_at, status, reason, doctor_id, doctors ( profiles ( full_name ), specialties ( name ) )`)
        .eq("patient_id", user.id)
        .order("scheduled_at", { ascending: true })
      if (!active) return
      if (error) {
        setError(error.message)
      } else {
        setAppointments((data as unknown as Appointment[]) || [])
      }
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [allowed])

  const counts = useMemo(() => {
    let pending = 0
    let confirmedUpcoming = 0
    let completed = 0
    for (const a of appointments) {
      if (a.status === "pending" && isUpcoming(a.scheduled_at)) pending++
      else if (a.status === "confirmed" && isUpcoming(a.scheduled_at)) confirmedUpcoming++
      else if (a.status === "completed") completed++
    }
    return { pending, confirmedUpcoming, completed }
  }, [appointments])

  const baseFiltered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return appointments.filter((a) => {
      const targetIso = dateField === "created_at" ? a.created_at : a.scheduled_at
      const day = appointmentDayISO(targetIso)
      if (fromDate && day < fromDate) return false
      if (toDate && day > toDate) return false
      if (q) {
        const docName = (a.doctors?.profiles?.full_name ?? "").toLowerCase()
        const spec = (a.doctors?.specialties?.name ?? "").toLowerCase()
        const reason = (a.reason ?? "").toLowerCase()
        if (!docName.includes(q) && !spec.includes(q) && !reason.includes(q)) return false
      }
      return true
    })
  }, [appointments, search, dateField, fromDate, toDate])

  const byStatus = useMemo(
    () => (filter === "all" ? baseFiltered : baseFiltered.filter((a) => a.status === filter)),
    [baseFiltered, filter]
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
  if (loading) return <LoadingSpinner label={t("Loading your appointments...", "ቀጠሮዎችዎ እየተጫኑ ነው...")} />
  if (error) return <p className="max-w-4xl mx-auto px-4 py-8 text-danger">{error}</p>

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

  const needsConfirmation = visible.filter((a) => a.status === "pending" && isUpcoming(a.scheduled_at))
  const confirmedUpcoming = visible.filter((a) => a.status === "confirmed" && isUpcoming(a.scheduled_at))
  const history = visible.filter(
    (a) =>
      a.status === "completed" ||
      a.status === "cancelled" ||
      (!isUpcoming(a.scheduled_at) && (a.status === "pending" || a.status === "confirmed"))
  )

  const statusExplanation = (appt: Appointment) => {
    if (appt.status === "pending") {
      return isUpcoming(appt.scheduled_at)
        ? t("Waiting for the doctor to confirm this booking.", "ሐኪሙ ይህን ቀጠሮ እስኪያረጋግጥ በመጠባበቅ ላይ ነው።")
        : t("This requested time has passed without confirmation.", "የተጠየቀው ሰዓት ሳይረጋገጥ አልፏል።")
    }
    if (appt.status === "confirmed") {
      return isUpcoming(appt.scheduled_at)
        ? t("Confirmed — join the video call when it is time.", "ተረጋግጧል — ሰዓቱ ሲደርስ የቪዲዮ ጥሪውን ይቀላቀሉ።")
        : t("Appointment time has passed.", "የቀጠሮው ሰዓት አልፏል።")
    }
    if (appt.status === "completed") return t("Consultation completed.", "ምክክሩ ተጠናቅቋል።")
    return t("This appointment was cancelled.", "ይህ ቀጠሮ ተሰርዟል።")
  }

  function renderCard(appt: Appointment) {
    const canJoin = appt.status === "confirmed" && isUpcoming(appt.scheduled_at)

    return (
      <article
        key={appt.id}
        className={`card border-l-4 ${BORDER_BY_STATUS[appt.status] ?? "border-l-primary"} p-4 sm:p-5 space-y-3`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile">
              <Stethoscope className="h-5 w-5 text-primary" />
            </span>
            <div className="min-w-0">
              <p className="font-bold text-base truncate">{doctorLabel(appt.doctors?.profiles?.full_name, lang)}</p>
              <p className="text-xs font-medium text-primary truncate">
                <Specialty name={appt.doctors?.specialties?.name} />
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <StatusBadge status={appt.status} />
            {canJoin && <JoinCallLink appointmentId={appt.id} />}
          </div>
        </div>

        <AppointmentTimestamps scheduledAt={appt.scheduled_at} createdAt={appt.created_at} />

        <p className="text-xs text-ink/70">{statusExplanation(appt)}</p>

        {appt.reason && (
          <p className="rounded-xl bg-tile px-3 py-2 text-xs text-ink/80">
            <span className="font-semibold">{t("Reason:", "ምክንያት፦")}</span> {appt.reason}
          </p>
        )}

        <AppointmentActions
          id={appt.id}
          doctorId={appt.doctor_id}
          scheduledAt={appt.scheduled_at}
          status={appt.status}
          onChanged={(patch) =>
            setAppointments((list) => list.map((a) => (a.id === appt.id ? { ...a, ...patch } : a)))
          }
        />
      </article>
    )
  }

  const showSections = !hasActiveFilters && sortMode === "upcoming_first"

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">{t("My Appointments", "ቀጠሮዎቼ")}</h1>
          <p className="text-sm text-ink/60 mt-1">
            {t(
              "See when each booking was placed, upcoming consultation times, and filter by visit or booked date.",
              "እያንዳንዱ ቀጠሮ መቼ እንደተያዘ፣ የሚመጡ ምክክሮችን ይመልከቱ እና በቀጠሮ ወይም በተያዘበት ቀን ያጣሩ።"
            )}
          </p>
        </div>
        <Link
          href="/book"
          className="btn-animated inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 sm:py-2.5 text-sm font-semibold hover:bg-primary-dark shrink-0"
        >
          <Plus className="h-4 w-4" />
          {t("Book Appointment", "ቀጠሮ ይያዙ")}
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="card p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between sm:justify-start gap-2 sm:gap-3">
          <span className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-peach text-accent-dark">
            <Clock className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xl sm:text-2xl font-bold font-serif leading-none">{counts.pending}</p>
            <p className="mt-1.5 text-[11px] sm:text-xs leading-tight text-ink/65">{t("Needs confirmation", "ማረጋገጫ የሚጠብቅ")}</p>
          </div>
        </div>
        <div className="card p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between sm:justify-start gap-2 sm:gap-3">
          <span className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xl sm:text-2xl font-bold font-serif leading-none">{counts.confirmedUpcoming}</p>
            <p className="mt-1.5 text-[11px] sm:text-xs leading-tight text-ink/65">{t("Confirmed upcoming", "የተረጋገጡ")}</p>
          </div>
        </div>
        <div className="card p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between sm:justify-start gap-2 sm:gap-3">
          <span className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile text-primary">
            <CalendarDays className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xl sm:text-2xl font-bold font-serif leading-none">{counts.completed}</p>
            <p className="mt-1.5 text-[11px] sm:text-xs leading-tight text-ink/65">{t("Completed", "የተጠናቀቁ")}</p>
          </div>
        </div>
      </div>

      <AppointmentFilters
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Search doctor, specialty, or reason...", "ሐኪም፣ ስፔሻሊቲ ወይም ምክንያት...")}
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
        statusItems={baseFiltered}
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
                    : t("No appointments yet.", "እስካሁን ቀጠሮ የለም።")}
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
              {needsConfirmation.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                    <h2 className="text-base font-bold">
                      {t("Waiting for Doctor Confirmation", "የሐኪም ማረጋገጫ የሚጠብቁ")} ({needsConfirmation.length})
                    </h2>
                  </div>
                  <div className="space-y-3">{needsConfirmation.map(renderCard)}</div>
                </section>
              )}

              {confirmedUpcoming.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-success" />
                    <h2 className="text-base font-bold">
                      {t("Confirmed & Upcoming", "የተረጋገጡና የሚመጡ")} ({confirmedUpcoming.length})
                    </h2>
                  </div>
                  <div className="space-y-3">{confirmedUpcoming.map(renderCard)}</div>
                </section>
              )}

              {history.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-ink/30" />
                    <h2 className="text-base font-bold text-ink/75">
                      {t("Past & Cancelled", "ያለፉና የተሰረዙ")} ({history.length})
                    </h2>
                  </div>
                  <div className="space-y-3">{history.map(renderCard)}</div>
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
