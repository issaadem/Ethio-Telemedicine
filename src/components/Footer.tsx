"use client"
import Logo from "@/components/Logo"
import { useLang } from "@/lib/useLang"
import Link from "next/link"

const columns = [
  { title: "Ethio Telemedicine", links: [{ label: "About Ethio Hospital", href: "/" }, { label: "Contact", href: "/" }] },
  { title: "For Patients", links: [{ label: "Find a Doctor", href: "/doctors" }, { label: "Book Appointment", href: "/book" }, { label: "Symptom Checker", href: "/symptom-check" }] },
  { title: "For Doctors", links: [{ label: "Doctor Dashboard", href: "/dashboard" }] },
  { title: "More", links: [{ label: "My Records", href: "/records" }, { label: "Voice Checker", href: "/voice-check" }] },
]

const AM: Record<string, string> = {
  "Ethio Telemedicine": "ኢትዮ ቴሌሜዲሲን",
  "For Patients": "ለታካሚዎች",
  "For Doctors": "ለሐኪሞች",
  "More": "ተጨማሪ",
  "About Ethio Hospital": "ስለ ኢትዮ ሆስፒታል",
  "Contact": "ያግኙን",
  "Find a Doctor": "ሐኪም ይፈልጉ",
  "Book Appointment": "ቀጠሮ ይያዙ",
  "Symptom Checker": "የሕመም ምልክት መፈተሻ",
  "Doctor Dashboard": "የሐኪም ዳሽቦርድ",
  "My Records": "የሕክምና መዝገቤ",
  "Voice Checker": "በድምፅ መፈተሻ"
}

export default function Footer() {
  const { t } = useLang()
  return (
    <footer className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-16 mt-10 md:mt-20">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-10 mb-8 sm:mb-10">
        {columns.map((col) => (
          <div key={t(col.title, AM[col.title])}>
            <h4 className="font-semibold mb-4">{t(col.title, AM[col.title])}</h4>
            <ul className="space-y-2">
              {col.links.map((l) => (
                <li key={t(l.label, AM[l.label])}>
                  <Link href={l.href} className="text-sm text-ink/60 hover:text-primary transition-colors">
                    {t(l.label, AM[l.label])}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border pt-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Logo size={28} />
          <span className="font-serif font-semibold">Ethio Telemedicine</span>
        </div>
        <p className="text-xs text-ink/50">{t("Addis Ababa, Ethiopia", "አዲስ አበባ ኢትዮጵያ")}</p>
      </div>
    </footer>
  )
}