"use client"
import { useEffect, useRef, useState } from "react"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { useLang, type Lang } from "@/lib/useLang"
import {
  ethiopianDaysInMonth,
  ethiopianMonthName,
  ethiopianToGregorian,
  gregorianToEthiopian,
  type CalendarDate,
} from "@/lib/ethioCalendar"

interface Props {
  value: string
  min: string
  max: string
  onChange: (value: string) => void
  inline?: boolean
  availableDates?: Set<string> | null
  availabilityLoading?: boolean
}

const WEEK = {
  en: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"],
  am: ["እሑ", "ሰኞ", "ማክ", "ረቡ", "ሐሙ", "ዓር", "ቅዳ"],
}

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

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

function labelOf(iso: string, lang: Lang) {
  const { y, m, d } = parse(iso)
  if (lang === "am") {
    const e = gregorianToEthiopian(y, m, d)
    return `${ethiopianMonthName(e.month)} ${e.day} ${e.year}`
  }
  return `${d} ${MONTHS_EN[m - 1]} ${y}`
}

export default function DatePicker({
  value,
  min,
  max,
  onChange,
  inline = false,
  availableDates,
  availabilityLoading = false,
}: Props) {
  const { t, lang } = useLang()
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState(value || min)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open || inline) return
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open, inline])

  const month = buildMonth(anchor, lang)
  const prevMonth = buildMonth(month.prev, lang)
  const nextMonth = buildMonth(month.next, lang)
  const canPrev = prevMonth.cells[prevMonth.cells.length - 1].iso >= min
  const canNext = nextMonth.cells[0].iso <= max
  const hasAvailability = availableDates !== undefined && availableDates !== null

  const calendarBody = (
    <>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => setAnchor(month.prev)}
          aria-label={t("Previous month", "ያለፈው ወር")}
          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-tile disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <p className="font-semibold">{month.title}</p>
        <button
          type="button"
          disabled={!canNext}
          onClick={() => setAnchor(month.next)}
          aria-label={t("Next month", "የሚቀጥለው ወር")}
          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-tile disabled:opacity-30"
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
          const outOfRange = cell.iso < min || cell.iso > max
          const selected = cell.iso === value
          const today = cell.iso === min
          const available = !hasAvailability || availableDates.has(cell.iso)

          let cellStyle = "hover:bg-tile"
          if (outOfRange) {
            cellStyle = "cursor-not-allowed text-ink/20"
          } else if (selected) {
            cellStyle = today
              ? "bg-primary font-bold ring-2 ring-accent ring-offset-2 ring-offset-surface"
              : "bg-primary font-bold"
          } else if (today) {
            if (hasAvailability && available) {
              cellStyle = "border-2 border-accent bg-success-soft font-bold text-success hover:opacity-90"
            } else if (hasAvailability) {
              cellStyle = "border-2 border-accent bg-tile/50 font-bold text-ink/55 hover:bg-tile"
            } else {
              cellStyle = "border-2 border-accent font-bold text-accent-dark hover:bg-peach"
            }
          } else if (hasAvailability) {
            cellStyle = available
              ? "bg-success-soft/80 font-semibold text-success hover:bg-success-soft"
              : "bg-tile/40 text-ink/40 hover:bg-tile"
          }

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={outOfRange}
              onClick={() => {
                onChange(cell.iso)
                if (!inline) setOpen(false)
              }}
              aria-pressed={selected}
              aria-label={`${labelOf(cell.iso, lang)}${today ? `, ${t("Today", "ዛሬ")}` : ""}${
                !outOfRange && hasAvailability
                  ? available
                    ? `, ${t("Available", "ክፍት")}`
                    : `, ${t("Unavailable", "ዝግ")}`
                  : ""
              }`}
              className={`relative flex h-10 flex-col items-center justify-center rounded-xl text-sm transition-colors ${cellStyle}`}
            >
              <span className="leading-none">{cell.label}</span>
              {!outOfRange && hasAvailability && available && (
                <span className={`mt-1 h-1 w-1 rounded-full ${selected ? "bg-current" : "bg-success"}`} />
              )}
            </button>
          )
        })}
      </div>

      {(inline || hasAvailability) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/70 pt-3 text-[11px] text-ink/70">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border-2 border-accent" />
            {t("Today", "ዛሬ")}
          </span>
          {hasAvailability && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-success" />
                {t("Doctor available", "ሐኪሙ የሚገኝበት")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-ink/25" />
                {t("Unavailable", "የማይገኝበት")}
              </span>
            </>
          )}
          {availabilityLoading && (
            <span className="text-ink/50">{t("Checking available days...", "ክፍት ቀናትን እየፈተሸ ነው...")}</span>
          )}
        </div>
      )}
    </>
  )

  if (inline) {
    return <div className="rounded-2xl border border-border bg-surface p-3 sm:p-4">{calendarBody}</div>
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (!open) setAnchor(value || min)
          setOpen(!open)
        }}
        className="flex w-full items-center justify-between rounded-xl border border-border bg-surface px-4 py-3 text-left text-base transition-colors hover:border-primary"
      >
        <span className={value ? "text-ink" : "text-ink/50"}>
          {value ? labelOf(value, lang) : t("Choose a date", "ቀን ይምረጡ")}
        </span>
        <CalendarDays className="h-5 w-5 text-primary" />
      </button>

      {open && (
        <div role="dialog" className="absolute left-0 right-0 z-30 mt-2 rounded-2xl border border-border bg-surface p-4 shadow-xl">
          {calendarBody}
        </div>
      )}
    </div>
  )
}
