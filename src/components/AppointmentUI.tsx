"use client"
import Link from "next/link"
import { Video } from "lucide-react"
import { useLang } from "@/lib/useLang"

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
    <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {filterList.map((f) => {
        const count = f === "all" ? items.length : items.filter((i) => i.status === f).length
        const active = value === f
        return (
          <button
            key={f}
            type="button"
            onClick={() => onChange(f)}
            aria-pressed={active}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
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