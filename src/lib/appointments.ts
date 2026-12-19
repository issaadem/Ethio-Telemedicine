import { formatSlot } from "@/lib/ethioDate"

interface HasDate {
  scheduled_at: string
}

export function sortUpcomingFirst<T extends HasDate>(items: T[]): T[] {
  const now = Date.now()
  const time = (i: T) => new Date(i.scheduled_at).getTime()
  const upcoming = items.filter((i) => time(i) >= now).sort((a, b) => time(a) - time(b))
  const past = items.filter((i) => time(i) < now).sort((a, b) => time(b) - time(a))
  return [...upcoming, ...past]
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