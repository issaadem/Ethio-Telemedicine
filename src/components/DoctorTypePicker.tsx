"use client"
import { useState } from "react"
import { doctorTypes } from "@/lib/doctorTypes"
import { specialtyLabel } from "@/lib/specialties"
import type { Lang } from "@/lib/useLang"

interface Props {
  specialties: string[]
  selectedId: string
  selectedOther: string
  onPickType: (id: string) => void
  onPickOther: (name: string) => void
  lang: Lang
}

export default function DoctorTypePicker({ specialties, selectedId, selectedOther, onPickType, onPickOther, lang }: Props) {
  const [showMore, setShowMore] = useState(false)
  const tr = (en: string, am: string) => (lang === "am" ? am : en)

  const visible = doctorTypes.filter((type) => type.id === "general" || specialties.some(type.match))
  const others = specialties.filter((name) => !doctorTypes.some((type) => type.match(name)))

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {visible.map((type) => {
          const selected = selectedId === type.id
          return (
            <button
              key={type.id}
              type="button"
              onClick={() => onPickType(type.id)}
              aria-pressed={selected}
              className={`flex items-start gap-2 rounded-2xl border px-3 py-3 text-left transition-colors ${
                selected ? "border-primary bg-primary/10" : "border-border bg-surface hover:border-primary"
              }`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tile">
                <type.icon className="h-5 w-5 text-primary" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-tight">{lang === "am" ? type.am : type.en}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-ink/55">
                  {lang === "am" ? type.hintAm : type.hintEn}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {others.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowMore((s) => !s)}
            className="text-sm font-medium text-primary hover:underline"
          >
            {showMore ? tr("Hide", "ደብቅ") : tr("More doctor types", "ሌሎች የሐኪም ዓይነቶች")}
          </button>
          {showMore && (
            <div className="mt-2 flex flex-wrap gap-2">
              {others.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => onPickOther(name)}
                  aria-pressed={selectedOther === name}
                  className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                    selectedOther === name
                      ? "border-primary bg-primary text-white"
                      : "border-border bg-surface hover:border-primary"
                  }`}
                >
                  {specialtyLabel(name, lang)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}