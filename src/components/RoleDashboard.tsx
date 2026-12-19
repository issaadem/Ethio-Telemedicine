"use client"
import { formatWhen } from "@/lib/appointments"
import { useLang } from "@/lib/useLang"
import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { CalendarCheck, FileText, Mic, Stethoscope, type LucideIcon } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/AuthProvider"

interface Appt {
  id: string
  scheduled_at: string
  status: string
}

const AM: Record<string, string> = {
  "Doctors": "ሐኪሞች",
  "Browse specialists": "ስፔሻሊስቶችን ይመልከቱ",
  "My Appointments": "ቀጠሮዎቼ",
  "Upcoming and past": "የሚመጡና ያለፉ",
  "Voice Checker": "በድምፅ መፈተሻ",
  "Speak in Amharic": "በአማርኛ ይናገሩ",
  "My Records": "የሕክምና መዝገቤ",
  "History and prescriptions": "ታሪክና የመድኃኒት ማዘዣ",
  "pending": "በመጠባበቅ ላይ",
  "confirmed": "የተረጋገጠ"
}

const primaryButton =
  "btn-animated bg-primary hover:bg-primary-dark text-white px-6 py-3 md:px-8 md:py-3.5 rounded-full font-medium"
const outlineButton =
  "btn-animated border border-border bg-surface px-6 py-3 md:px-8 md:py-3.5 rounded-full font-medium hover:border-primary"

const patientTiles: { label: string; desc: string; href: string; icon: LucideIcon }[] = [
  { label: "Doctors", desc: "Browse specialists", href: "/doctors", icon: Stethoscope },
  { label: "My Appointments", desc: "Upcoming and past", href: "/my-appointments", icon: CalendarCheck },
  { label: "Voice Checker", desc: "Speak in Amharic", href: "/voice-check", icon: Mic },
  { label: "My Records", desc: "History and prescriptions", href: "/records", icon: FileText },
]

function Hero({ eyebrow, text, children }: { eyebrow: string; text: string; children: ReactNode }) {
  const { t } = useLang()
  return (
    <section className="card hero-enter p-5 sm:p-8 md:p-12 mb-5 md:mb-8">
      <p className="text-accent font-semibold mb-2">{eyebrow}</p>
      <h1 className="text-2xl sm:text-3xl md:text-5xl font-bold leading-tight mb-3">{t("Welcome to Ethio Hospital", "ወደ ኢትዮ ሆስፒታል እንኳን ደህና መጡ")}</h1>
      <p className="text-sm md:text-base text-ink/60 max-w-xl mb-5 md:mb-8">{text}</p>
      <div className="flex flex-wrap gap-3">{children}</div>
    </section>
  )
}

function PatientDashboard({ userId, firstName }: { userId: string; firstName: string }) {
  const { t } = useLang()
  const [next, setNext] = useState<Appt | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let active = true
    supabase
      .from("appointments")
      .select("id, scheduled_at, status")
      .eq("patient_id", userId)
      .in("status", ["pending", "confirmed"])
      .gte("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: true })
      .limit(1)
      .then(({ data }) => {
        if (!active) return
        setNext((data?.[0] as Appt | undefined) ?? null)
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
        text={t("Book a video consultation with an Ethio Hospital specialist, or describe your symptoms in Amharic or English and get guided to the right care.", "ከኢትዮ ሆስፒታል ስፔሻሊስት ጋር የቪዲዮ ምክክር ይያዙ ወይም ምልክቶችዎን በአማርኛ ወይም በእንግሊዝኛ ገልጸው ወደ ትክክለኛው ሕክምና ይመሩ")}
      >
        <Link href="/book" className={primaryButton}>{t("Book Appointment", "ቀጠሮ ይያዙ")}</Link>
        <Link href="/symptom-check" className={outlineButton}>{t("Symptom Checker", "የሕመም ምልክት መፈተሻ")}</Link>
      </Hero>

      <section className="card p-4 sm:p-6 mb-5 md:mb-8">
        <h2 className="text-lg font-bold mb-3">{t("Next appointment", "ቀጣይ ቀጠሮ")}</h2>
        {!loaded && <p className="text-sm text-ink/50">{t("Checking your schedule...", "መርሐ ግብርዎ እየታየ ነው...")}</p>}
        {loaded && next && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-semibold">{formatWhen(next.scheduled_at, t("en-US", "am-ET"))}</p>
              <span className="inline-block mt-2 text-xs font-medium px-3 py-1 rounded-full bg-tile text-ink/70">
                {t(next.status, AM[next.status])}
              </span>
            </div>
            <Link href="/my-appointments" className={outlineButton}>{t("View Appointments", "ቀጠሮዎችን ይመልከቱ")}</Link>
          </div>
        )}
        {loaded && !next && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-ink/60">{t("You have no upcoming appointments.", "የሚመጣ ቀጠሮ የለዎትም")}</p>
            <Link href="/book" className="text-sm font-medium text-primary hover:underline">{t("Book one now", "አሁን ይያዙ")}</Link>
          </div>
        )}
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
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
  const { t } = useLang()
  const [counts, setCounts] = useState<{ pending: number; upcoming: number } | null>(null)

  useEffect(() => {
    let active = true
    supabase
      .from("appointments")
      .select("id, scheduled_at, status")
      .eq("doctor_id", userId)
      .then(({ data }) => {
        if (!active) return
        const rows = (data as Appt[] | null) ?? []
        const now = Date.now()
        setCounts({
          pending: rows.filter((r) => r.status === "pending").length,
          upcoming: rows.filter((r) => r.status === "confirmed" && new Date(r.scheduled_at).getTime() >= now).length,
        })
      })
    return () => {
      active = false
    }
  }, [userId])

  return (
    <>
      <Hero
        eyebrow={t(`Hello, Dr. ${firstName}`, `ሰላም ዶ/ር ${firstName}`)}
        text={t("Review appointment requests, confirm your schedule, join video calls and write prescriptions.", "የቀጠሮ ጥያቄዎችን ይመልከቱ መርሐ ግብርዎን ያረጋግጡ የቪዲዮ ጥሪዎችን ይቀላቀሉ እና መድኃኒት ይዘዙ")}
      >
        <Link href="/dashboard" className={primaryButton}>{t("View Appointments", "ቀጠሮዎችን ይመልከቱ")}</Link>
      </Hero>

      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="card p-4 sm:p-6">
          <p className="text-sm text-ink/60 mb-1">{t("Pending requests", "በመጠባበቅ ላይ ያሉ ጥያቄዎች")}</p>
          <p className="text-4xl font-bold font-serif">{counts ? counts.pending : "-"}</p>
        </div>
        <div className="card p-4 sm:p-6">
          <p className="text-sm text-ink/60 mb-1">{t("Confirmed upcoming", "የተረጋገጡ ቀጣይ ቀጠሮዎች")}</p>
          <p className="text-4xl font-bold font-serif">{counts ? counts.upcoming : "-"}</p>
        </div>
      </section>
    </>
  )
}

function AdminDashboard({ firstName }: { firstName: string }) {
  const { t } = useLang()
  return (
    <Hero
      eyebrow={t(`Hello, ${firstName}`, `ሰላም ${firstName}`)}
      text={t("See hospital-wide statistics for appointments, patients and payments.", "የቀጠሮ የታካሚና የክፍያ አጠቃላይ የሆስፒታል ስታቲስቲክስ ይመልከቱ")}
    >
      <Link href="/admin" className={primaryButton}>{t("Open Admin Dashboard", "የአስተዳዳሪ ዳሽቦርዱን ክፈት")}</Link>
    </Hero>
  )
}

export default function RoleDashboard() {
  const { role, userId, fullName } = useAuth()
  const firstName = fullName?.split(" ")[0] || "there"

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 md:py-10">
      {role === "patient" && userId && <PatientDashboard userId={userId} firstName={firstName} />}
      {role === "doctor" && userId && <DoctorDashboard userId={userId} firstName={firstName} />}
      {role === "admin" && <AdminDashboard firstName={firstName} />}
    </div>
  )
}