"use client"
import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  FilePlus2,
  List,
  Loader2,
  Search,
  User,
  X,
} from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useRequireRole } from "@/lib/useRequireRole"
import { useLang } from "@/lib/useLang"
import LoadingSpinner from "@/components/LoadingSpinner"
import { FilterTabs, JoinCallLink, StatusBadge, type StatusFilter } from "@/components/AppointmentUI"
import AppointmentsCalendar from "@/components/AppointmentsCalendar"
import { appointmentDayISO, isUpcoming, relativeDayBadge, sortUpcomingFirst } from "@/lib/appointments"
import { formatDay, formatSlot, todayInAddis } from "@/lib/ethioDate"
import { timeLabels } from "@/lib/slotTime"

interface Appointment {
  id: string
  scheduled_at: string
  created_at: string
  status: string
  patient_id: string
  profiles: { full_name: string } | null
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
  const { lang, t } = useLang()
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [prescribedIds, setPrescribedIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [actionError, setActionError] = useState("")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [filter, setFilter] = useState<StatusFilter>("all")
  const [search, setSearch] = useState("")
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
          .select(`id, scheduled_at, created_at, status, patient_id, reason, profiles ( full_name )`)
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

  const today = todayInAddis()

  const counts = useMemo(() => {
    let pending = 0
    let todayCount = 0
    let confirmedUpcoming = 0
    let completed = 0
    for (const a of appointments) {
      const day = appointmentDayISO(a.scheduled_at)
      if (a.status === "pending" && isUpcoming(a.scheduled_at)) pending++
      if (day === today && (a.status === "pending" || a.status === "confirmed")) todayCount++
      if (a.status === "confirmed" && isUpcoming(a.scheduled_at)) confirmedUpcoming++
      if (a.status === "completed") completed++
    }
    return { pending, todayCount, confirmedUpcoming, completed }
  }, [appointments, today])

  if (!allowed) return <LoadingSpinner label={t("Checking access...", "ፈቃድ እየተረጋገጠ ነው...")} />
  if (loading) return <LoadingSpinner label={t("Loading your appointments...", "ቀጠሮዎች እየተጫኑ ነው...")} />
  if (error) return <p className="max-w-5xl mx-auto px-4 py-8 text-danger">{error}</p>

  const q = search.trim().toLowerCase()
  const filteredBase = appointments.filter((a) => {
    if (!q) return true
    const name = (a.profiles?.full_name ?? "").toLowerCase()
    const reason = (a.reason ?? "").toLowerCase()
    return name.includes(q) || reason.includes(q)
  })
  const byStatus = filter === "all" ? filteredBase : filteredBase.filter((a) => a.status === filter)
  const visible = sortUpcomingFirst(
    selectedDay ? byStatus.filter((a) => appointmentDayISO(a.scheduled_at) === selectedDay) : byStatus
  )

  const pendingList = visible.filter((a) => a.status === "pending" && isUpcoming(a.scheduled_at))
  const confirmedList = visible.filter((a) => a.status === "confirmed" && isUpcoming(a.scheduled_at))
  const historyList = visible.filter(
    (a) =>
      a.status === "completed" ||
      a.status === "cancelled" ||
      (!isUpcoming(a.scheduled_at) && (a.status === "pending" || a.status === "confirmed"))
  )

  function renderCard(appt: Appointment) {
    const time = timeLabels(appt.scheduled_at, lang)
    const rel = relativeDayBadge(appt.scheduled_at, lang)
    const isBusy = busyId === appt.id
    const hasRx = prescribedIds.has(appt.id)

    return (
      <article
        key={appt.id}
        className={`card border-l-4 ${BORDER_BY_STATUS[appt.status] ?? "border-l-primary"} p-4 sm:p-5 space-y-3`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-ink">{formatDay(appt.scheduled_at, lang)}</span>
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
              {hasRx && (
                <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
                  {t("Prescribed", "መድኃኒት ታዟል")}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm font-semibold text-primary">
              {time.primary}
              {time.secondary && <span className="font-normal text-ink/55"> ({time.secondary})</span>}
            </p>
          </div>
          <StatusBadge status={appt.status} />
        </div>

        <div className="flex items-center gap-3 border-t border-border/60 pt-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile">
            <User className="h-5 w-5 text-primary" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold truncate">{appt.profiles?.full_name || t("Patient", "ታካሚ")}</p>
            <p className="text-[11px] text-ink/50">
              {t("Requested on:", "የተጠየቀበት ቀን፦")} {formatSlot(appt.created_at, lang)}
            </p>
          </div>
        </div>

        {appt.reason && (
          <p className="rounded-xl bg-tile px-3 py-2 text-sm text-ink/80">
            <span className="font-semibold">{t("Patient note:", "የታካሚው ማስታወሻ፦")}</span> {appt.reason}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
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

  const showSections = filter === "all" && !selectedDay

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold">{t("Doctor Appointments", "የሐኪም ቀጠሮዎች")}</h1>
        <p className="text-sm text-ink/60 mt-1">
          {t(
            "Review patient requests, join video consultations, and write prescriptions.",
            "የታካሚ ጥያቄዎችን ያረጋግጡ፣ የቪዲዮ ምክክር ይቀላቀሉ እና መድኃኒት ይዘዙ።"
          )}
        </p>
      </div>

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
            <p className="text-xs text-ink/60">{t("Today's schedule", "የዛሬ ቀጠሮዎች")}</p>
          </div>
        </div>
        <div className="card p-3 sm:p-4 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xl sm:text-2xl font-bold font-serif">{counts.confirmedUpcoming}</p>
            <p className="text-xs text-ink/60">{t("Upcoming confirmed", "የተረጋገጡ")}</p>
          </div>
        </div>
        <div className="card p-3 sm:p-4 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile text-ink/70">
            <Check className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xl sm:text-2xl font-bold font-serif">{counts.completed}</p>
            <p className="text-xs text-ink/60">{t("Completed", "የተጠናቀቁ")}</p>
          </div>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {actionError}
        </p>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search patient or reason...", "ታካሚ ወይም ምክንያት ይፈልጉ...")}
            className="w-full rounded-full border border-border bg-surface py-2 pl-10 pr-4 text-sm text-ink focus:border-primary focus:outline-none"
          />
        </div>
        <div className="inline-flex self-start rounded-full bg-tile p-1">
          <button
            type="button"
            onClick={() => {
              setView("list")
              setSelectedDay("")
            }}
            aria-pressed={view === "list"}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
              view === "list" ? "bg-primary" : "text-ink/70 hover:text-ink"
            }`}
          >
            <List className="h-4 w-4" />
            {t("List", "ዝርዝር")}
          </button>
          <button
            type="button"
            onClick={() => setView("calendar")}
            aria-pressed={view === "calendar"}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
              view === "calendar" ? "bg-primary" : "text-ink/70 hover:text-ink"
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            {t("Calendar", "ካሌንደር")}
          </button>
        </div>
      </div>

      <FilterTabs items={filteredBase} value={filter} onChange={setFilter} />

      <div className={view === "calendar" ? "grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start" : ""}>
        {view === "calendar" && (
          <div className="lg:sticky lg:top-6">
            <AppointmentsCalendar items={byStatus} selectedDay={selectedDay} onSelectDay={setSelectedDay} />
          </div>
        )}

        <div className="space-y-6">
          {visible.length === 0 ? (
            <div className="card p-8 text-center space-y-3">
              <p className="text-ink/60 text-sm">
                {selectedDay
                  ? t("No appointments on this date.", "በዚህ ቀን ቀጠሮ የለም።")
                  : filter === "all"
                    ? t("No appointments scheduled.", "ምንም ቀጠሮ የለም።")
                    : t(`No ${filter} appointments.`, "በዚህ ምድብ ቀጠሮ የለም።")}
              </p>
              {selectedDay && (
                <button
                  type="button"
                  onClick={() => setSelectedDay("")}
                  className="text-sm font-semibold text-primary hover:underline"
                >
                  {t("Show all dates", "ሁሉንም ቀናት አሳይ")}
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
