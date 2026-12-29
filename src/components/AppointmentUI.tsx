"use client"
import Link from "next/link"
import { CalendarDays, Clock, Video } from "lucide-react"
import { useLang } from "@/lib/useLang"
import { relativeBookedBadge, relativeDayBadge } from "@/lib/appointments"
import { formatDay } from "@/lib/ethioDate"
import { timeLabels } from "@/lib/slotTime"

export type StatusFilter = "all" | "pending" | "confirmed" | "completed" | "cancelled"

const filterList: StatusFilter[] = ["all", "pending", "confirmed", "completed", "cancelled"]

const LABELS_EN: Record<string, string> = {
  all: "All",
  pending: "Pending",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
}

const LABELS_AM: Record<string, string> = {
  all: "ሁሉም",
  pending: "በመጠባበቅ ላይ",
  confirmed: "የተረጋገጠ",
  completed: "የተጠናቀቀ",
  cancelled: "የተሰረዘ",
}

const statusStyles: Record<string, string> = {
  pending: "bg-peach text-accent-dark",
  confirmed: "bg-success-soft text-success",
  completed: "bg-tile text-ink/60",
  cancelled: "bg-danger-soft text-danger",
}

export function StatusBadge({ status }: { status: string }) {
  const { lang } = useLang()
  const label = (lang === "am" ? LABELS_AM : LABELS_EN)[status] ?? status
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[status] || "bg-tile text-ink/70"}`}>
      {label}
    </span>
  )
}

export function JoinCallLink({ appointmentId }: { appointmentId: string }) {
  const { t } = useLang()
  return (
    <Link
      href={`/call/${appointmentId}`}
      className="btn-animated inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold hover:bg-primary-dark"
    >
      <Video className="h-4 w-4" />
      {t("Join", "ይቀላቀሉ")}
    </Link>
  )
}

export function FilterTabs({
  items,
  value,
  onChange,
}: {
  items: { status: string }[]
  value: StatusFilter
  onChange: (value: StatusFilter) => void
}) {
  const { lang } = useLang()
  const labels = lang === "am" ? LABELS_AM : LABELS_EN
  return (
    <div className="flex flex-wrap gap-1.5 sm:gap-2">
      {filterList.map((f) => {
        const count = f === "all" ? items.length : items.filter((i) => i.status === f).length
        const active = value === f
        return (
          <button
            key={f}
            type="button"
            onClick={() => onChange(f)}
            aria-pressed={active}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-semibold transition-colors ${
              active ? "bg-primary" : "bg-tile text-ink/70 hover:bg-border"
            }`}
          >
            {labels[f]} <span className={active ? "opacity-80" : "text-ink/50"}>{count}</span>
          </button>
        )
      })}
    </div>
  )
}

export function BookedBadge({ createdAt }: { createdAt?: string | null }) {
  const { lang } = useLang()
  const badge = relativeBookedBadge(createdAt, lang)
  if (!badge) return null
  const toneClass =
    badge.tone === "today"
      ? "bg-accent/20 text-accent-dark"
      : badge.tone === "recent"
        ? "bg-primary/15 text-primary"
        : "bg-surface text-ink/70 border border-border/70"

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${toneClass}`}>
      {badge.label}
    </span>
  )
}

export function AppointmentTimestamps({
  scheduledAt,
  createdAt,
  bookedTitle,
}: {
  scheduledAt: string
  createdAt?: string | null
  bookedTitle?: { en: string; am: string }
}) {
  const { lang, t } = useLang()
  const visitTime = timeLabels(scheduledAt, lang)
  const relVisit = relativeDayBadge(scheduledAt, lang)
  const bookedTime = createdAt ? timeLabels(createdAt, lang) : null

  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      <div className="rounded-xl bg-tile/70 border border-border/50 px-3 py-2.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-ink/55">
            <CalendarDays className="h-3.5 w-3.5 text-primary shrink-0" />
            {t("Appointment Time", "የቀጠሮ ጊዜ")}
          </span>
          {relVisit && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                relVisit.tone === "today"
                  ? "bg-accent/20 text-accent-dark"
                  : relVisit.tone === "tomorrow"
                    ? "bg-primary/15 text-primary"
                    : "bg-surface text-ink/60"
              }`}
            >
              {relVisit.label}
            </span>
          )}
        </div>
        <p className="text-sm font-bold text-ink truncate">{formatDay(scheduledAt, lang)}</p>
        <p className="text-xs font-semibold text-primary">
          {visitTime.primary}
          {visitTime.secondary && <span className="font-normal text-ink/55"> ({visitTime.secondary})</span>}
        </p>
      </div>

      {createdAt && bookedTime && (
        <div className="rounded-xl bg-tile/45 border border-border/50 px-3 py-2.5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-ink/55">
              <Clock className="h-3.5 w-3.5 text-accent shrink-0" />
              {bookedTitle ? t(bookedTitle.en, bookedTitle.am) : t("Booked On", "የተያዘበት ጊዜ")}
            </span>
            <BookedBadge createdAt={createdAt} />
          </div>
          <p className="text-sm font-semibold text-ink/85 truncate">{formatDay(createdAt, lang)}</p>
          <p className="text-xs text-ink/60">
            {bookedTime.primary}
            {bookedTime.secondary && <span className="text-ink/45"> ({bookedTime.secondary})</span>}
          </p>
        </div>
      )}
    </div>
  )
}
