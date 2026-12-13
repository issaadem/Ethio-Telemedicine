"use client"
import { useLang } from "@/lib/useLang"
import Link from "next/link"
import { Video } from "lucide-react"

export type StatusFilter = "all" | "pending" | "confirmed" | "completed" | "cancelled"

const filterList: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
]

const AM: Record<string, string> = { All: "ሁሉም", Pending: "በመጠባበቅ ላይ", Confirmed: "የተረጋገጠ", Completed: "የተጠናቀቀ", Cancelled: "የተሰረዘ", pending: "በመጠባበቅ ላይ", confirmed: "የተረጋገጠ", completed: "የተጠናቀቀ", cancelled: "የተሰረዘ" }

const statusStyles: Record<string, string> = {
  pending: "bg-tile text-ink/70",
  confirmed: "bg-primary/10 text-primary",
  completed: "bg-tile text-ink/50",
  cancelled: "bg-red-50 text-red-600",
}

export function StatusBadge({ status }: { status: string }) {
  const { t } = useLang()
  return (
    <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full capitalize ${statusStyles[status] || "bg-tile text-ink/70"}`}>
      {t(status, AM[status] ?? status)}
    </span>
  )
}

export function JoinCallLink({ appointmentId }: { appointmentId: string }) {
  const { t } = useLang()
  return (
    <Link
      href={`/call/${appointmentId}`}
      className="btn-animated shrink-0 inline-flex items-center gap-1.5 bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-full text-sm font-medium"
    >
      <Video className="w-4 h-4" />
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
  const { t } = useLang()
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {filterList.map((f) => {
        const count = f.value === "all" ? items.length : items.filter((i) => i.status === f.value).length
        const active = value === f.value
        return (
          <button
            key={f.value}
            type="button"
            onClick={() => onChange(f.value)}
            aria-pressed={active}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              active ? "bg-primary text-white" : "bg-tile text-ink/70 hover:bg-border"
            }`}
          >
            {t(f.label, AM[f.label])} <span className={active ? "text-white/80" : "text-ink/50"}>{count}</span>
          </button>
        )
      })}
    </div>
  )
}