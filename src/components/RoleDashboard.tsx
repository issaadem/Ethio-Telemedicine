"use client"
import { appointmentDayISO, isUpcoming, sortUpcomingFirst } from "@/lib/appointments"
import { formatDay, todayInAddis } from "@/lib/ethioDate"
import { doctorLabel } from "@/lib/doctorName"
import { useLang } from "@/lib/useLang"
import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import {
  Bot,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  Loader2,
  Pill,
  Stethoscope,
  Video,
  X,
  type LucideIcon,
} from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/AuthProvider"
import { AppointmentTimestamps, BookedBadge, StatusBadge } from "@/components/AppointmentUI"
import { Specialty } from "@/components/T"
import AdminDashboardView from "@/components/admin/AdminDashboardView"

interface Appt {
  id: string
  scheduled_at: string
  created_at: string
  status: string
  doctors: { profiles: { full_name: string } | null; specialties: { name: string } | null } | null
}

interface DoctorAppt {
  id: string
  scheduled_at: string
  created_at: string
  status: string
  patient_id: string
  reason: string | null
  profiles: { full_name: string; phone?: string | null } | null
}

interface DoctorRx {
  id: string
  patient_id: string
  medication: string
  dosage: string
  created_at: string
}

const AM: Record<string, string> = {
  "Doctors": "ሐኪሞች",
  "Browse specialists": "ስፔሻሊስቶችን ይመልከቱ",
  "My Appointments": "ቀጠሮዎቼ",
  "Upcoming and past": "የሚመጡና ያለፉ",
  "My Records": "የሕክምና መዝገቤ",
  "History and prescriptions": "ታሪክና የመድኃኒት ማዘዣ",
}

const primaryButton =
  "btn-animated inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary-dark text-white px-6 py-3 md:px-8 md:py-3.5 rounded-full font-medium"
const outlineButton =
  "btn-animated inline-flex items-center justify-center gap-2 border border-border bg-surface px-6 py-3 md:px-8 md:py-3.5 rounded-full font-medium hover:border-primary"

const patientTiles: { label: string; desc: string; href: string; icon: LucideIcon }[] = [
  { label: "Doctors", desc: "Browse specialists", href: "/doctors", icon: Stethoscope },
  { label: "My Appointments", desc: "Upcoming and past", href: "/my-appointments", icon: CalendarCheck },
  { label: "My Records", desc: "History and prescriptions", href: "/records", icon: FileText },
]

function Hero({ eyebrow, text, children }: { eyebrow: string; text: string; children: ReactNode }) {
  const { t } = useLang()
  return (
    <section className="card hero-enter p-5 sm:p-8 md:p-12 mb-5 md:mb-8">
      <p className="text-accent font-semibold mb-2">{eyebrow}</p>
      <h1 className="text-2xl sm:text-3xl md:text-5xl font-bold leading-tight mb-3">{t("Welcome to Ethio Hospital", "ወደ ኢትዮ ሆስፒታል እንኳን ደህና መጡ")}</h1>
      <p className="text-sm md:text-base text-ink/60 max-w-xl mb-5 md:mb-8">{text}</p>
      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 sm:gap-3">{children}</div>
    </section>
  )
}

function PatientDashboard({ userId, firstName }: { userId: string; firstName: string }) {
  const { lang, t } = useLang()
  const [next, setNext] = useState<Appt | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let active = true
    supabase
      .from("appointments")
      .select("id, scheduled_at, created_at, status, doctors ( profiles ( full_name ), specialties ( name ) )")
      .eq("patient_id", userId)
      .in("status", ["pending", "confirmed"])
      .gte("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: true })
      .limit(1)
      .then(({ data }) => {
        if (!active) return
        setNext((data?.[0] as unknown as Appt | undefined) ?? null)
        setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [userId])

  return (
    <>
      <Hero
        eyebrow={t(`Hello, ${firstName}`, `ሰላም ${firstName}`)}
        text={t("Book a video consultation with an Ethio Hospital specialist, or open the Booking Assistant to get guided in Amharic or English.", "ከኢትዮ ሆስፒታል ስፔሻሊስት ጋር የቪዲዮ ምክክር ይያዙ ወይም በአማርኛና በእንግሊዝኛ የሚመራውን የቀጠሮ ረዳት ይጠቀሙ።")}
      >
        <Link href="/book" className={`${primaryButton} w-full sm:w-auto`}>
          <CalendarPlus className="w-4 h-4" />
          {t("Book Appointment", "ቀጠሮ ይያዙ")}
        </Link>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("open-assistant"))}
          className={`${outlineButton} w-full sm:w-auto`}
        >
          <Bot className="w-4 h-4 text-primary" />
          {t("Booking Assistant", "የቀጠሮ ረዳት")}
        </button>
      </Hero>

      <section className="card p-4 sm:p-6 mb-5 md:mb-8">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-lg font-bold">{t("Next appointment", "ቀጣይ ቀጠሮ")}</h2>
          {next && <StatusBadge status={next.status} />}
        </div>
        {!loaded && <p className="text-sm text-ink/50">{t("Checking your schedule...", "መርሐ ግብርዎ እየታየ ነው...")}</p>}
        {loaded && next && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{doctorLabel(next.doctors?.profiles?.full_name, lang)}</p>
                <p className="text-xs font-medium text-primary">
                  <Specialty name={next.doctors?.specialties?.name} />
                </p>
              </div>
              <Link href="/my-appointments" className={outlineButton}>{t("View Appointments", "ቀጠሮዎችን ይመልከቱ")}</Link>
            </div>
            <AppointmentTimestamps scheduledAt={next.scheduled_at} createdAt={next.created_at} />
          </div>
        )}
        {loaded && !next && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-ink/60">{t("You have no upcoming appointments.", "የሚመጣ ቀጠሮ የለዎትም")}</p>
            <Link href="/book" className="text-sm font-medium text-primary hover:underline">{t("Book one now", "አሁን ይያዙ")}</Link>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {patientTiles.map((tile) => (
          <Link key={tile.href} href={tile.href} className="card btn-animated p-4 sm:p-5 flex flex-col gap-2 sm:gap-3">
            <span className="w-11 h-11 rounded-full bg-tile flex items-center justify-center">
              <tile.icon className="w-5 h-5 text-primary" />
            </span>
            <div>
              <p className="font-semibold text-sm">{t(tile.label, AM[tile.label])}</p>
              <p className="text-xs text-ink/50">{t(tile.desc, AM[tile.desc])}</p>
            </div>
          </Link>
        ))}
      </section>
    </>
  )
}

function DoctorDashboard({ userId, firstName }: { userId: string; firstName: string }) {
  const { lang, t } = useLang()
  const [appointments, setAppointments] = useState<DoctorAppt[] | null>(null)
  const [prescriptions, setPrescriptions] = useState<DoctorRx[]>([])
  const [specialty, setSpecialty] = useState("")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [pendingQuickFilter, setPendingQuickFilter] = useState<"all" | "booked_today" | "visits_today">("all")

  useEffect(() => {
    let active = true
    Promise.all([
      supabase
        .from("appointments")
        .select("id, scheduled_at, created_at, status, patient_id, reason, profiles ( full_name, phone )")
        .eq("doctor_id", userId)
        .order("scheduled_at", { ascending: true }),
      supabase
        .from("prescriptions")
        .select("id, patient_id, medication, dosage, created_at")
        .eq("doctor_id", userId)
        .order("created_at", { ascending: false })
        .limit(4),
      supabase.from("doctors").select("specialties ( name )").eq("id", userId).maybeSingle(),
    ]).then(([apptRes, rxRes, docRes]) => {
      if (!active) return
      setAppointments((apptRes.data as unknown as DoctorAppt[] | null) ?? [])
      setPrescriptions((rxRes.data as DoctorRx[] | null) ?? [])
      const docData = docRes.data as unknown as { specialties: { name: string } | null } | null
      setSpecialty(docData?.specialties?.name ?? "")
    })
    return () => {
      active = false
    }
  }, [userId])

  async function updateStatus(id: string, status: string) {
    setBusyId(id)
    const { data, error } = await supabase.from("appointments").update({ status }).eq("id", id).select("id")
    setBusyId(null)
    if (!error && data && data.length > 0) {
      setAppointments((prev) => (prev ? prev.map((a) => (a.id === id ? { ...a, status } : a)) : prev))
    }
  }

  const today = todayInAddis()
  const rows = appointments ?? []
  const pendingRequests = sortUpcomingFirst(rows.filter((r) => r.status === "pending" && isUpcoming(r.scheduled_at)))
  const filteredPending = pendingRequests.filter((r) => {
    if (pendingQuickFilter === "booked_today") return appointmentDayISO(r.created_at) === today
    if (pendingQuickFilter === "visits_today") return appointmentDayISO(r.scheduled_at) === today
    return true
  })
  const confirmedUpcoming = sortUpcomingFirst(rows.filter((r) => r.status === "confirmed" && isUpcoming(r.scheduled_at)))
  const todayCount = rows.filter(
    (r) => appointmentDayISO(r.scheduled_at) === today && (r.status === "pending" || r.status === "confirmed")
  ).length
  const completedCount = rows.filter((r) => r.status === "completed").length
  const nextCall = confirmedUpcoming[0] ?? null

  const patientNameById = new Map<string, string>()
  for (const r of rows) {
    if (r.profiles?.full_name) patientNameById.set(r.patient_id, r.profiles.full_name)
  }

  return (
    <div className="space-y-6">
      <Hero
        eyebrow={
          specialty
            ? `${t(`Hello, Dr. ${firstName}`, `ሰላም ዶ/ር ${firstName}`)} · ${specialty}`
            : t(`Hello, Dr. ${firstName}`, `ሰላም ዶ/ር ${firstName}`)
        }
        text={t(
          "Review appointment requests, confirm your schedule, join video calls and write prescriptions.",
          "የቀጠሮ ጥያቄዎችን ይመልከቱ፣ መርሐ ግብርዎን ያረጋግጡ፣ የቪዲዮ ጥሪዎችን ይቀላቀሉ እና መድኃኒት ይዘዙ።"
        )}
      >
        <Link href="/dashboard" className={primaryButton}>
          {t("Manage Appointments", "ቀጠሮዎችን ያስተዳድሩ")}
        </Link>
      </Hero>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="card p-4 sm:p-5 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-peach text-accent-dark">
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl sm:text-3xl font-bold font-serif">{appointments ? pendingRequests.length : "-"}</p>
            <p className="text-xs text-ink/60">{t("Pending requests", "ማረጋገጫ የሚጠብቁ")}</p>
          </div>
        </div>
        <div className="card p-4 sm:p-5 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile text-primary">
            <CalendarDays className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl sm:text-3xl font-bold font-serif">{appointments ? todayCount : "-"}</p>
            <p className="text-xs text-ink/60">{t("Today's visits", "የዛሬ ቀጠሮዎች")}</p>
          </div>
        </div>
        <div className="card p-4 sm:p-5 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl sm:text-3xl font-bold font-serif">{appointments ? confirmedUpcoming.length : "-"}</p>
            <p className="text-xs text-ink/60">{t("Confirmed upcoming", "የተረጋገጡ")}</p>
          </div>
        </div>
        <div className="card p-4 sm:p-5 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile text-ink/70">
            <Check className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl sm:text-3xl font-bold font-serif">{appointments ? completedCount : "-"}</p>
            <p className="text-xs text-ink/60">{t("Completed", "የተጠናቀቁ")}</p>
          </div>
        </div>
      </section>

      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-lg font-bold">{t("Next Confirmed Consultation", "ቀጣይ የተረጋገጠ ምክክር")}</h2>
          <Link href="/dashboard" className="text-xs font-semibold text-primary hover:underline">
            {t("Full schedule", "ሙሉ መርሐ ግብር")}
          </Link>
        </div>
        {!appointments ? (
          <p className="text-sm text-ink/50">{t("Loading schedule...", "በመጫን ላይ...")}</p>
        ) : nextCall ? (
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="font-bold text-base truncate">
                  {nextCall.profiles?.full_name || `${t("Patient", "ታካሚ")} #${nextCall.patient_id.slice(0, 6)}`}
                </p>
                {nextCall.reason && <p className="text-xs text-ink/65">{nextCall.reason}</p>}
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <Link
                  href={`/call/${nextCall.id}`}
                  className="btn-animated inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold hover:bg-primary-dark"
                >
                  <Video className="h-4 w-4" />
                  {t("Join Call", "ጥሪ ጀምር")}
                </Link>
                <Link
                  href={`/prescribe/${nextCall.id}?patientId=${nextCall.patient_id}`}
                  className="btn-animated inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold hover:bg-accent-dark"
                >
                  <FilePlus2 className="h-4 w-4" />
                  {t("Prescribe", "መድኃኒት እዘዝ")}
                </Link>
              </div>
            </div>
            <AppointmentTimestamps scheduledAt={nextCall.scheduled_at} createdAt={nextCall.created_at} />
          </div>
        ) : (
          <p className="text-sm text-ink/60">
            {t("No confirmed upcoming consultations right now.", "በአሁኑ ጊዜ የተረጋገጠ ቀጣይ ምክክር የለም።")}
          </p>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t("Requests Waiting Confirmation", "ማረጋገጫ የሚጠብቁ ጥያቄዎች")}</h2>
            <Link href="/dashboard" className="text-xs font-semibold text-primary hover:underline">
              {t("View all", "ሁሉንም ይመልከቱ")}
            </Link>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", t("All Pending", "ሁሉም")],
                ["booked_today", t("Booked Today", "ዛሬ የተያዙ")],
                ["visits_today", t("Visits Today", "የዛሬ ቀጠሮ")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPendingQuickFilter(id)}
                aria-pressed={pendingQuickFilter === id}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  pendingQuickFilter === id ? "bg-primary" : "bg-tile text-ink/70 hover:bg-border"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {!appointments ? (
            <p className="text-sm text-ink/50">{t("Loading...", "በመጫን ላይ...")}</p>
          ) : filteredPending.length === 0 ? (
            <p className="text-sm text-ink/60">
              {pendingQuickFilter === "all"
                ? t("You have no pending requests.", "በመጠባበቅ ላይ ያለ ጥያቄ የለም።")
                : t("No pending requests match this filter.", "ከዚህ ማጣሪያ ጋር የሚዛመድ ጥያቄ የለም።")}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredPending.slice(0, 4).map((appt) => (
                <div key={appt.id} className="rounded-2xl border border-border p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">
                        {appt.profiles?.full_name || `${t("Patient", "ታካሚ")} #${appt.patient_id.slice(0, 6)}`}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <BookedBadge createdAt={appt.created_at} />
                      </div>
                    </div>
                    <StatusBadge status={appt.status} />
                  </div>
                  <AppointmentTimestamps scheduledAt={appt.scheduled_at} createdAt={appt.created_at} />
                  {appt.reason && <p className="text-xs text-ink/70 line-clamp-2">{appt.reason}</p>}
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyId === appt.id}
                      onClick={() => void updateStatus(appt.id, "confirmed")}
                      className="btn-animated inline-flex items-center gap-1 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold hover:bg-primary-dark disabled:opacity-60"
                    >
                      {busyId === appt.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      {t("Confirm", "አረጋግጥ")}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === appt.id}
                      onClick={() => void updateStatus(appt.id, "cancelled")}
                      className="btn-animated inline-flex items-center gap-1 rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger-soft disabled:opacity-60"
                    >
                      <X className="h-3.5 w-3.5" />
                      {t("Decline", "ሰርዝ")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t("Recent Prescriptions", "የቅርብ ጊዜ የመድኃኒት ማዘዣዎች")}</h2>
            <Link href="/dashboard" className="text-xs font-semibold text-primary hover:underline">
              {t("Appointments", "ቀጠሮዎች")}
            </Link>
          </div>
          {!appointments ? (
            <p className="text-sm text-ink/50">{t("Loading...", "በመጫን ላይ...")}</p>
          ) : prescriptions.length === 0 ? (
            <p className="text-sm text-ink/60">
              {t("No prescriptions written yet.", "እስካሁን የተጻፈ የመድኃኒት ማዘዣ የለም።")}
            </p>
          ) : (
            <div className="space-y-2.5">
              {prescriptions.map((rx) => (
                <div key={rx.id} className="flex items-start gap-3 rounded-2xl bg-tile p-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-primary">
                    <Pill className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{rx.medication}</p>
                    <p className="text-xs text-ink/70 truncate">
                      {rx.dosage} · {patientNameById.get(rx.patient_id) || `${t("Patient", "ታካሚ")} #${rx.patient_id.slice(0, 6)}`}
                    </p>
                    <p className="text-[11px] text-ink/50 mt-0.5">{formatDay(rx.created_at, lang)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default function RoleDashboard() {
  const { role, userId, fullName } = useAuth()
  const firstName = fullName?.split(" ")[0] || "there"

  if (role === "admin") {
    return <AdminDashboardView firstName={firstName} />
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 md:py-10">
      {role === "patient" && userId && <PatientDashboard userId={userId} firstName={firstName} />}
      {role === "doctor" && userId && <DoctorDashboard userId={userId} firstName={firstName} />}
    </div>
  )
}
