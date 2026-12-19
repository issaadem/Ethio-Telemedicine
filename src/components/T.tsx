"use client"
import { useLang, type Lang } from "@/lib/useLang"
import { specialtyLabel } from "@/lib/specialties"

export default function T({ en, am }: { en: string; am: string }) {
  const { lang } = useLang()
  return <>{lang === "am" ? am : en}</>
}

export function specialtyName(name: string | null | undefined, lang: Lang) {
  if (!name) return ""
  return specialtyLabel(name, lang)
}

export function Specialty({ name }: { name?: string | null }) {
  const { lang } = useLang()
  return <>{specialtyName(name, lang)}</>
}