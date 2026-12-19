import { addDaysISO, todayInAddis } from "@/lib/ethioDate"
import { ethiopianMonthName, gregorianToEthiopian } from "@/lib/ethioCalendar"
import type { Lang } from "@/lib/useLang"

const WEEKDAYS_AM = ["እሑድ", "ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ"]
const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export interface DayChip {
  date: string
  label: string
}

export function dayChips(lang: Lang, count = 7): DayChip[] {
  const today = todayInAddis()
  const chips: DayChip[] = []
  for (let i = 0; i < count; i++) {
    const date = addDaysISO(today, i)
    const [y, m, d] = date.split("-").map(Number)
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
    let name = lang === "am" ? WEEKDAYS_AM[weekday] : WEEKDAYS_EN[weekday]
    if (i === 0) name = lang === "am" ? "ዛሬ" : "Today"
    if (i === 1) name = lang === "am" ? "ነገ" : "Tomorrow"
    if (lang === "am") {
      const e = gregorianToEthiopian(y, m, d)
      chips.push({ date, label: `${name} (${ethiopianMonthName(e.month)} ${e.day})` })
    } else {
      chips.push({ date, label: `${name} (${MONTHS_EN[m - 1]} ${d})` })
    }
  }
  return chips
}