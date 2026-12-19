import { ethiopianMonthName, gregorianToEthiopian } from "@/lib/ethioCalendar"
import { ethiopianTime, standardTime12 } from "@/lib/slotTime"

const TZ = "Africa/Addis_Ababa"
const SLOT_SEPARATOR = " \u00b7 "

const WEEKDAYS_AM = ["እሑድ", "ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ"]
const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MONTHS_AM_GREGORIAN = ["ጃንዋሪ", "ፌብሩዋሪ", "ማርች", "ኤፕሪል", "ሜይ", "ጁን", "ጁላይ", "ኦገስት", "ሴፕቴምበር", "ኦክቶበር", "ኖቬምበር", "ዲሴምበር"]
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

export type Lang = "am" | "en"

interface AddisParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

function pad(n: number) {
  return String(n).padStart(2, "0")
}

function addisParts(date: Date): AddisParts {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
  const map: Record<string, string> = {}
  for (const part of fmt.formatToParts(date)) map[part.type] = part.value
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
  }
}

export function dateInAddis(date: Date): string {
  const p = addisParts(date)
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`
}

export function todayInAddis(): string {
  return dateInAddis(new Date())
}

export function isValidDateISO(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function addDaysISO(value: string, days: number): string {
  const [y, m, d] = value.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

function weekdayOf(value: string): number {
  const [y, m, d] = value.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export function monthName(month: number, lang: Lang): string {
  return (lang === "am" ? MONTHS_AM_GREGORIAN : MONTHS_EN)[month - 1]
}

export function formatDay(iso: string, lang: Lang): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const p = addisParts(date)
  const weekday = weekdayOf(`${p.year}-${pad(p.month)}-${pad(p.day)}`)
  if (lang === "am") {
    const e = gregorianToEthiopian(p.year, p.month, p.day)
    return `${WEEKDAYS_AM[weekday]} ${ethiopianMonthName(e.month)} ${e.day} ${e.year} ዓ.ም`
  }
  return `${WEEKDAYS_EN[weekday]}, ${p.day} ${MONTHS_EN[p.month - 1]} ${p.year}`
}

export function formatTime(iso: string, lang: Lang = "en"): string {
  return lang === "am" ? ethiopianTime(iso) : standardTime12(iso)
}

export function formatSlot(iso: string, lang: Lang): string {
  if (Number.isNaN(new Date(iso).getTime())) return iso
  return `${formatDay(iso, lang)}${SLOT_SEPARATOR}${formatTime(iso, lang)}`
}

export function nowDescription(): string {
  const now = new Date()
  const p = addisParts(now)
  const date = `${p.year}-${pad(p.month)}-${pad(p.day)}`
  return `${WEEKDAYS_EN[weekdayOf(date)]} ${date}, ${pad(p.hour)}:${pad(p.minute)} (Africa/Addis_Ababa, UTC+3)`
}