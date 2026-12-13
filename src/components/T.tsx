"use client"
import { useLang } from "@/lib/useLang"

const SPECIALTIES: Record<string, string> = {
  Cardiology: "የልብ ሕክምና", Neurology: "የነርቭ ሕክምና", Pediatrics: "የሕፃናት ሕክምና", "General Medicine": "ጠቅላላ ሕክምና",
  Dermatology: "የቆዳ ሕክምና", Psychiatry: "የአእምሮ ሕክምና", Orthopedics: "የአጥንት ሕክምና", Gynecology: "የማህፀን ሕክምና",
  Ophthalmology: "የዓይን ሕክምና", "Internal Medicine": "የውስጥ ደዌ ሕክምና", ENT: "የጆሮ አፍንጫና ጉሮሮ ሕክምና",
}

export function specialtyName(name: string | undefined, lang: string) {
  return (lang === "am" && name && SPECIALTIES[name]) || name || ""
}

export function Specialty({ name }: { name?: string }) {
  const { lang } = useLang()
  return <>{specialtyName(name, lang)}</>
}

export default function T({ en, am }: { en: string; am: string }) {
  const { t } = useLang()
  return <>{t(en, am)}</>
}
