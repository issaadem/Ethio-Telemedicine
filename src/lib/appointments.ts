import { addDaysISO, dateInAddis, formatSlot, todayInAddis } from "@/lib/ethioDate"

interface HasDate {
  scheduled_at: string
}

export type AppointmentDateField = "scheduled_at" | "created_at"
export type AppointmentDatePreset =
  | "all"
  | "today"
  | "tomorrow"
  | "booked_today"
  | "last7"
  | "next7"
  | "custom"
export type AppointmentSortMode =
  | "upcoming_first"
  | "newest_booked"
  | "oldest_booked"
  | "soonest_appt"
  | "latest_appt"

export function sortUpcomingFirst<T extends HasDate>(items: T[]): T[] {
  const now = Date.now()
  const time = (i: T) => new Date(i.scheduled_at).getTime()
  const upcoming = items.filter((i) => time(i) >= now).sort((a, b) => time(a) - time(b))
  const past = items.filter((i) => time(i) < now).sort((a, b) => time(b) - time(a))
  return [...upcoming, ...past]
}

export function sortAppointments<T extends { scheduled_at: string; created_at?: string }>(
  items: T[],
  mode: AppointmentSortMode
): T[] {
  if (mode === "upcoming_first") return sortUpcomingFirst(items)
  const copy = [...items]
  if (mode === "newest_booked") {
    copy.sort((a, b) => new Date(b.created_at ?? b.scheduled_at).getTime() - new Date(a.created_at ?? a.scheduled_at).getTime())
  } else if (mode === "oldest_booked") {
    copy.sort((a, b) => new Date(a.created_at ?? a.scheduled_at).getTime() - new Date(b.created_at ?? b.scheduled_at).getTime())
  } else if (mode === "soonest_appt") {
    copy.sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
  } else {
    copy.sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime())
  }
  return copy
}

function storedLang(): "am" | "en" {
  try {
    return localStorage.getItem("lang") === "en" ? "en" : "am"
  } catch {
    return "am"
  }
}

export function formatWhen(iso: string, locale?: string) {
  const lang = locale ? (locale.toLowerCase().startsWith("en") ? "en" : "am") : storedLang()
  return formatSlot(iso, lang)
}

export function isUpcoming(iso: string) {
  return new Date(iso).getTime() > Date.now()
}

export function appointmentDayISO(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  return dateInAddis(d)
}

export function relativeDayBadge(iso: string, lang: "am" | "en"): { label: string; tone: "today" | "tomorrow" | "past" } | null {
  const day = appointmentDayISO(iso)
  if (!day) return null
  const today = todayInAddis()
  if (day === today) {
    return { label: lang === "am" ? "ዛሬ" : "Today", tone: "today" }
  }
  if (day === addDaysISO(today, 1)) {
    return { label: lang === "am" ? "ነገ" : "Tomorrow", tone: "tomorrow" }
  }
  if (day < today) {
    return { label: lang === "am" ? "ያለፈ" : "Past", tone: "past" }
  }
  return null
}

export function relativeBookedBadge(
  createdIso: string | null | undefined,
  lang: "am" | "en"
): { label: string; tone: "today" | "recent" | "older" } | null {
  if (!createdIso) return null
  const day = appointmentDayISO(createdIso)
  if (!day) return null
  const today = todayInAddis()
  const elapsedMs = Date.now() - new Date(createdIso).getTime()

  if (day === today) {
    if (elapsedMs >= 0 && elapsedMs < 2 * 60_000) {
      return { label: lang === "am" ? "አሁን የተያዘ" : "Just booked", tone: "today" }
    }
    if (elapsedMs >= 0 && elapsedMs < 60 * 60_000) {
      const mins = Math.max(1, Math.floor(elapsedMs / 60_000))
      return { label: lang === "am" ? `ከ${mins} ደቂቃ በፊት` : `Booked ${mins}m ago`, tone: "today" }
    }
    if (elapsedMs >= 0 && elapsedMs < 6 * 60 * 60_000) {
      const hrs = Math.max(1, Math.floor(elapsedMs / 3_600_000))
      return { label: lang === "am" ? `ከ${hrs} ሰዓት በፊት` : `Booked ${hrs}h ago`, tone: "today" }
    }
    return { label: lang === "am" ? "ዛሬ የተያዘ" : "Booked Today", tone: "today" }
  }

  if (day === addDaysISO(today, -1)) {
    return { label: lang === "am" ? "ትናንት የተያዘ" : "Booked Yesterday", tone: "recent" }
  }

  const diffDays = Math.round(
    (new Date(`${today}T00:00:00Z`).getTime() - new Date(`${day}T00:00:00Z`).getTime()) / 86_400_000
  )
  if (diffDays >= 2 && diffDays <= 7) {
    return { label: lang === "am" ? `ከ${diffDays} ቀን በፊት` : `Booked ${diffDays}d ago`, tone: "older" }
  }

  return null
}

export function rangeForPreset(
  preset: AppointmentDatePreset,
  currentDateField: AppointmentDateField
): { dateField: AppointmentDateField; fromDate: string; toDate: string } {
  const today = todayInAddis()
  if (preset === "all") return { dateField: currentDateField, fromDate: "", toDate: "" }
  if (preset === "today") return { dateField: "scheduled_at", fromDate: today, toDate: today }
  if (preset === "tomorrow") {
    const tmr = addDaysISO(today, 1)
    return { dateField: "scheduled_at", fromDate: tmr, toDate: tmr }
  }
  if (preset === "booked_today") return { dateField: "created_at", fromDate: today, toDate: today }
  if (preset === "last7") return { dateField: currentDateField, fromDate: addDaysISO(today, -6), toDate: today }
  if (preset === "next7") return { dateField: "scheduled_at", fromDate: today, toDate: addDaysISO(today, 6) }
  return { dateField: currentDateField, fromDate: "", toDate: "" }
}
