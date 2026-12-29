"use client"
import type { ReactNode } from "react"
import { CalendarDays, List, Search } from "lucide-react"
import { useLang } from "@/lib/useLang"
import { FilterTabs, type StatusFilter } from "@/components/AppointmentUI"
import type {
  AppointmentDateField,
  AppointmentDatePreset,
  AppointmentSortMode,
} from "@/lib/appointments"

interface Props {
  search: string
  onSearchChange: (val: string) => void
  searchPlaceholder: string
  dateField: AppointmentDateField
  onDateFieldChange: (val: AppointmentDateField) => void
  preset: AppointmentDatePreset
  onSelectPreset: (val: AppointmentDatePreset) => void
  fromDate: string
  toDate: string
  onFromDateChange: (val: string) => void
  onToDateChange: (val: string) => void
  sortMode: AppointmentSortMode
  onSortModeChange: (val: AppointmentSortMode) => void
  statusItems: { status: string }[]
  statusFilter: StatusFilter
  onStatusFilterChange: (val: StatusFilter) => void
  view: "list" | "calendar"
  onViewChange: (val: "list" | "calendar") => void
  extraControls?: ReactNode
  totalCount: number
  visibleCount: number
  hasActiveFilters: boolean
  onClear: () => void
}

export default function AppointmentFilters({
  search,
  onSearchChange,
  searchPlaceholder,
  dateField,
  onDateFieldChange,
  preset,
  onSelectPreset,
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
  sortMode,
  onSortModeChange,
  statusItems,
  statusFilter,
  onStatusFilterChange,
  view,
  onViewChange,
  extraControls,
  totalCount,
  visibleCount,
  hasActiveFilters,
  onClear,
}: Props) {
  const { t } = useLang()

  const presets: [AppointmentDatePreset, string][] = [
    ["all", t("All Dates", "ሁሉም ቀናት")],
    ["booked_today", t("Booked Today", "ዛሬ የተያዙ")],
    ["today", t("Visits Today", "የዛሬ ቀጠሮ")],
    ["tomorrow", t("Tomorrow", "ነገ")],
    ["last7", t("Last 7D", "ያለፉት 7 ቀን")],
    ["next7", t("Next 7D", "ቀጣይ 7 ቀን")],
  ]

  return (
    <section className="card p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-ink/60">{t("Filter by:", "ማጣሪያ በ፦")}</span>
          <div className="inline-flex rounded-full bg-tile p-1">
            <button
              type="button"
              onClick={() => onDateFieldChange("scheduled_at")}
              aria-pressed={dateField === "scheduled_at"}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                dateField === "scheduled_at" ? "bg-primary" : "text-ink/70 hover:text-ink"
              }`}
            >
              {t("Appointment Date", "የቀጠሮ ቀን")}
            </button>
            <button
              type="button"
              onClick={() => onDateFieldChange("created_at")}
              aria-pressed={dateField === "created_at"}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                dateField === "created_at" ? "bg-primary" : "text-ink/70 hover:text-ink"
              }`}
            >
              {t("Booked Date", "የተያዘበት ቀን")}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {presets.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelectPreset(id)}
              aria-pressed={preset === id}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                preset === id ? "bg-primary" : "bg-tile text-ink/75 hover:bg-border"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className={`grid gap-2.5 sm:grid-cols-2 ${extraControls ? "lg:grid-cols-6" : "lg:grid-cols-4"}`}>
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-xl border border-border bg-surface py-2 pl-10 pr-3 text-sm text-ink focus:border-primary focus:outline-none"
          />
        </div>

        <input
          type="date"
          aria-label={t("From date", "ከቀን")}
          value={fromDate}
          onChange={(e) => onFromDateChange(e.target.value)}
          className="min-w-0 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
        />

        <input
          type="date"
          aria-label={t("To date", "እስከ ቀን")}
          value={toDate}
          onChange={(e) => onToDateChange(e.target.value)}
          className="min-w-0 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
        />

        {extraControls}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
        <FilterTabs items={statusItems} value={statusFilter} onChange={onStatusFilterChange} />

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label={t("Sort appointments", "ቅደም ተከተል")}
            value={sortMode}
            onChange={(e) => onSortModeChange(e.target.value as AppointmentSortMode)}
            className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink focus:border-primary focus:outline-none"
          >
            <option value="upcoming_first">{t("Upcoming Visits First", "መጀመሪያ የሚመጡ ቀጠሮዎች")}</option>
            <option value="newest_booked">{t("Newest Booked First", "መጀመሪያ አዲስ የተያዙ")}</option>
            <option value="oldest_booked">{t("Oldest Booked First", "መጀመሪያ ቀድሞ የተያዙ")}</option>
            <option value="soonest_appt">{t("Earliest Visit Date", "ቀድሞ የታቀዱ")}</option>
            <option value="latest_appt">{t("Latest Visit Date", "ዘግይቶ የታቀዱ")}</option>
          </select>

          <div className="inline-flex rounded-full bg-tile p-1">
            <button
              type="button"
              onClick={() => onViewChange("list")}
              aria-pressed={view === "list"}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                view === "list" ? "bg-primary" : "text-ink/70 hover:text-ink"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              {t("List", "ዝርዝር")}
            </button>
            <button
              type="button"
              onClick={() => onViewChange("calendar")}
              aria-pressed={view === "calendar"}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                view === "calendar" ? "bg-primary" : "text-ink/70 hover:text-ink"
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              {t("Calendar", "ካሌንደር")}
            </button>
          </div>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs text-ink/60">
          <span>
            {t("Showing", "እየታየ ያለው")} <strong>{visibleCount}</strong> {t("of", "ከ")} {totalCount}{" "}
            {t("appointments", "ቀጠሮዎች")}
          </span>
          <button type="button" onClick={onClear} className="font-semibold text-primary hover:underline">
            {t("Clear all filters", "ሁሉንም ማጣሪያ አጽዳ")}
          </button>
        </div>
      )}
    </section>
  )
}
