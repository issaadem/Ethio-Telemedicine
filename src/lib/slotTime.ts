const TZ = "Africa/Addis_Ababa"

function addisHM(iso: string): { h: number; m: number } | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const map: Record<string, string> = {}
  for (const part of parts) map[part.type] = part.value
  return { h: Number(map.hour), m: Number(map.minute) }
}

function pad(n: number) {
  return String(n).padStart(2, "0")
}

export function standardTime24(iso: string): string {
  const hm = addisHM(iso)
  if (!hm) return iso
  return `${pad(hm.h)}:${pad(hm.m)}`
}

export function standardTime12(iso: string): string {
  const hm = addisHM(iso)
  if (!hm) return iso
  const suffix = hm.h >= 12 ? "PM" : "AM"
  const hour = hm.h % 12 === 0 ? 12 : hm.h % 12
  return `${hour}:${pad(hm.m)} ${suffix}`
}

export function ethiopianTime(iso: string): string {
  const hm = addisHM(iso)
  if (!hm) return iso
  const shifted = (hm.h + 6) % 12
  const hour = shifted === 0 ? 12 : shifted
  let period = "ጠዋት"
  if (hm.h < 6) period = "ሌሊት"
  else if (hm.h < 12) period = "ጠዋት"
  else if (hm.h < 13) period = "ቀን"
  else if (hm.h < 18) period = "ከሰዓት"
  else period = "ማታ"
  return `${hour}:${pad(hm.m)} ${period}`
}

export function timeLabels(iso: string, lang: "am" | "en") {
  if (lang === "am") return { primary: ethiopianTime(iso), secondary: standardTime24(iso) }
  return { primary: standardTime12(iso), secondary: "" }
}