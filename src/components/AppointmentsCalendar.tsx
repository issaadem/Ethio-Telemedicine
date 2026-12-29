"use client"
import { useMemo, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useLang, type Lang } from "@/lib/useLang"
import { dateInAddis, formatDay, todayInAddis } from "@/lib/ethioDate"
import {
  ethiopianDaysInMonth,
  ethiopianMonthName,
  ethiopianToGregorian,
  gregorianToEthiopian,
  type CalendarDate,
} from "@/lib/ethioCalendar"

interface CalendarItem {
  id: string
  scheduled_at: string
  created_at?: string
  status: string
}

interface Props {
  items: CalendarItem[]
  selectedDay: string
  onSelectDay: (isoDay: string) => void
  dateMode?: "scheduled" | "created"
}

const WEEK = {
  en: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"],
  am: ["እሑ", "ሰኞ", "ማክ", "ረቡ", "ሐሙ", "ዓር", "ቅዳ"],
}

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

function pad(n: number) {
  return String(n).padStart(2, "0")
}

function parse(v: string) {
  const [y, m, d] = v.split("-").map(Number)
  return { y, m, d }
}

function toISO(y: number, m: number, d: number) {
  return `${y}-${pad(m)}-${pad(d)}`
}

function fromGregorian(g: CalendarDate) {
  return toISO(g.year, g.month, g.day)
}

interface Cell {
  label: number
  iso: string
}

interface Month {
  title: string
  startDay: number
  cells: Cell[]
  prev: string
  next: string
}

function buildMonth(anchor: string, lang: Lang): Month {
  const { y, m, d } = parse(anchor)
  if (lang === "am") {
    const e = gregorianToEthiopian(y, m, d)
    const length = ethiopianDaysInMonth(e.year, e.month)
    const cells: Cell[] = Array.from({ length }, (_, i) => ({
      label: i + 1,
      iso: fromGregorian(ethiopianToGregorian(e.year, e.month, i + 1)),
    }))
    const first = parse(cells[0].iso)
    const prevYear = e.month === 1 ? e.year - 1 : e.year
    const prevMonth = e.month === 1 ? 13 : e.month - 1
    const nextYear = e.month === 13 ? e.year + 1 : e.year
    const nextMonth = e.month === 13 ? 1 : e.month + 1
    return {
      title: `${ethiopianMonthName(e.month)} ${e.year}`,
      startDay: new Date(Date.UTC(first.y, first.m - 1, first.d)).getUTCDay(),
      cells,
      prev: fromGregorian(ethiopianToGregorian(prevYear, prevMonth, 1)),
      next: fromGregorian(ethiopianToGregorian(nextYear, nextMonth, 1)),
    }
  }
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const prev = new Date(Date.UTC(y, m - 2, 1))
  const next = new Date(Date.UTC(y, m, 1))
  return {
    title: `${MONTHS_EN[m - 1]} ${y}`,
    startDay: new Date(Date.UTC(y, m - 1, 1)).getUTCDay(),
    cells: Array.from({ length }, (_, i) => ({ label: i + 1, iso: toISO(y, m, i + 1) })),
    prev: toISO(prev.getUTCFullYear(), prev.getUTCMonth() + 1, 1),
    next: toISO(next.getUTCFullYear(), next.getUTCMonth() + 1, 1),
  }
}

const DOT_COLOR: Record<string, string> = {
  pending: "bg-accent",
  confirmed: "bg-success",
  completed: "bg-primary/60",
  cancelled: "bg-danger/70",
}

export default function AppointmentsCalendar({
  items,
  selectedDay,
  onSelectDay,
  dateMode = "scheduled",
}: Props) {
  const { lang, t } = useLang()
  const today = todayInAddis()
  const [anchor, setAnchor] = useState(selectedDay || today)

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>()
    for (const item of items) {
      const targetIso = dateMode === "created" && item.created_at ? item.created_at : item.scheduled_at
      const dt = new Date(targetIso)
      if (Number.isNaN(dt.getTime())) continue
      const key = dateInAddis(dt)
      const list = map.get(key)
      if (list) list.push(item)
      else map.set(key, [item])
    }
    return map
  }, [items, dateMode])

  const month = buildMonth(anchor, lang)

  return (
    <div className="card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setAnchor(month.prev)}
          aria-label={t("Previous month", "ያለፈው ወር")}
          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-tile"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-2">
            <p className="font-semibold">{month.title}</p>
            <button
              type="button"
              onClick={() => {
                setAnchor(today)
                onSelectDay(today)
              }}
              className="rounded-full bg-tile px-2.5 py-0.5 text-xs font-semibold text-primary hover:bg-border"
            >
              {t("Today", "ዛሬ")}
            </button>
          </div>
          <span className="text-[10px] font-medium text-ink/50">
            {dateMode === "created"
              ? t("Showing by Booked Date", "በተያዘበት ቀን የቀረበ")
              : t("Showing by Appointment Date", "በቀጠሮ ቀን የቀረበ")}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setAnchor(month.next)}
          aria-label={t("Next month", "የሚቀጥለው ወር")}
          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-tile"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 text-center text-xs font-medium text-ink/50">
        {WEEK[lang].map((w) => (
          <span key={w} className="py-1">
            {w}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: month.startDay }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {month.cells.map((cell) => {
          const dayItems = byDay.get(cell.iso) ?? []
          const selected = selectedDay === cell.iso
          const isToday = cell.iso === today
          const hasAny = dayItems.length > 0
          const statuses = Array.from(new Set(dayItems.map((i) => i.status))).slice(0, 3)

          let style = "hover:bg-tile text-ink"
          if (selected) {
            style = isToday
              ? "bg-primary font-bold ring-2 ring-accent ring-offset-2 ring-offset-surface"
              : "bg-primary font-bold"
          } else if (isToday) {
            style = "border-2 border-accent bg-peach/40 font-bold text-ink hover:bg-peach/70"
          } else if (hasAny) {
            style = "bg-tile/80 font-semibold text-ink hover:bg-tile"
          }

          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => onSelectDay(selected ? "" : cell.iso)}
              aria-pressed={selected}
              className={`relative flex h-12 flex-col items-center justify-center rounded-xl text-sm transition-colors ${style}`}
            >
              <span className="leading-none">{cell.label}</span>
              {hasAny && (
                <span className="mt-1.5 flex items-center gap-0.5">
                  {statuses.map((s) => (
                    <span
                      key={s}
                      className={`h-1.5 w-1.5 rounded-full ${selected ? "bg-current" : DOT_COLOR[s] || "bg-primary"}`}
                    />
                  ))}
                  {dayItems.length > 3 && (
                    <span className={`text-[9px] font-bold ${selected ? "opacity-90" : "text-ink/70"}`}>+</span>
                  )}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-[11px] text-ink/70">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border-2 border-accent" />
            {t("Today", "ዛሬ")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-accent" />
            {t("Pending", "በመጠባበቅ ላይ")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-success" />
            {t("Confirmed", "የተረጋገጠ")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary/60" />
            {t("Completed", "የተጠናቀቀ")}
          </span>
        </div>

        {selectedDay && (
          <button
            type="button"
            onClick={() => onSelectDay("")}
            className="font-semibold text-primary hover:underline"
          >
            {t("Show all dates", "ሁሉንም ቀናት አሳይ")}
          </button>
        )}
      </div>

      {selectedDay && (
        <p className="mt-2 text-xs font-medium text-primary">
          {t("Filtered by:", "የተመረጠው ቀን፦")} {formatDay(`${selectedDay}T12:00:00+03:00`, lang)}
        </p>
      )}
    </div>
  )
}
