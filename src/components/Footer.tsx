"use client"
import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowRight, Check } from "lucide-react"
import Logo from "@/components/Logo"
import { useLang } from "@/lib/useLang"

export default function Footer() {
  const { t } = useLang()
  const pathname = usePathname()
  const [email, setEmail] = useState("")
  const [subscribed, setSubscribed] = useState(false)

  function handleSubscribe(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setSubscribed(true)
    setEmail("")
  }

  function scrollToSection(e: React.MouseEvent<HTMLAnchorElement>, id: string) {
    if (pathname !== "/") return
    e.preventDefault()
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <footer className="mt-10 md:mt-20 rounded-t-[2rem] bg-sidebar text-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 md:py-16">
        <div className="grid gap-8 md:grid-cols-[1.2fr_1.6fr_1.4fr]">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <Logo size={32} variant="white" />
              <span className="font-serif text-lg font-bold tracking-tight">
                {t("Ethio Telemedicine", "ኢትዮ ቴሌሜዲሲን")}
              </span>
            </Link>
            <p className="text-sm text-white/70 max-w-xs leading-relaxed">
              {t(
                "Your hospital care partner in Addis Ababa — live video consultations and Amharic voice booking.",
                "በአዲስ አበባ የጤና አጋርዎ — የቀጥታ ቪዲዮ ምክክር እና የአማርኛ ድምፅ ቀጠሮ።"
              )}
            </p>
            <Link
              href="/signup"
              className="btn-animated inline-block rounded-full bg-accent hover:bg-accent-dark px-6 py-2.5 text-sm font-semibold text-on-accent"
            >
              {t("Get Started", "ይጀምሩ")}
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold text-sm mb-3.5 text-white">{t("Care", "ሕክምና")}</h4>
              <ul className="space-y-2.5 text-sm text-white/70">
                <li>
                  <Link
                    href="/#specialties"
                    onClick={(e) => scrollToSection(e, "specialties")}
                    className="hover:text-white transition-colors"
                  >
                    {t("Specialties", "ስፔሻሊቲዎች")}
                  </Link>
                </li>
                <li>
                  <Link href="/book" className="hover:text-white transition-colors">
                    {t("Book Appointment", "ቀጠሮ ይያዙ")}
                  </Link>
                </li>
                <li>
                  <Link href="/records" className="hover:text-white transition-colors">
                    {t("My Records", "የሕክምና መዝገቤ")}
                  </Link>
                </li>
                <li>
                  <Link href="/my-appointments" className="hover:text-white transition-colors">
                    {t("My Appointments", "ቀጠሮዎቼ")}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-sm mb-3.5 text-white">{t("Platform", "መድረክ")}</h4>
              <ul className="space-y-2.5 text-sm text-white/70">
                <li>
                  <Link
                    href="/#how-it-works"
                    onClick={(e) => scrollToSection(e, "how-it-works")}
                    className="hover:text-white transition-colors"
                  >
                    {t("How It Works", "አሰራሩ")}
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#faq"
                    onClick={(e) => scrollToSection(e, "faq")}
                    className="hover:text-white transition-colors"
                  >
                    {t("FAQ", "ተደጋጋሚ ጥያቄዎች")}
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-white transition-colors">
                    {t("Sign In", "ይግቡ")}
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard" className="hover:text-white transition-colors">
                    {t("Doctor Portal", "የሐኪም መግቢያ")}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-white">{t("Health Updates", "የጤና መረጃዎች")}</h4>
            <p className="text-xs text-white/70">
              {t(
                "Receive hospital announcements and specialist availability updates.",
                "የሆስፒታል ማስታወቂያዎችን እና የሐኪሞችን የመገኘት መረጃ ያግኙ።"
              )}
            </p>
            <form onSubmit={handleSubscribe} className="relative flex items-center">
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (subscribed) setSubscribed(false)
                }}
                placeholder={t("Enter your email", "ኢሜይልዎን ያስገቡ")}
                aria-label={t("Email for updates", "ኢሜይል")}
                className="w-full rounded-full border border-white/25 bg-white/10 py-2.5 pl-4 pr-12 text-sm text-white placeholder:text-white/50 focus:border-accent focus:outline-none"
                required
              />
              <button
                type="submit"
                aria-label={t("Subscribe", "ተመዝገብ")}
                className="btn-animated absolute right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#272c64]"
              >
                {subscribed ? <Check className="h-4 w-4 text-success" /> : <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
            {subscribed && (
              <p className="text-xs text-accent">{t("Thanks! We will keep you updated.", "እናመሰግናለን! መረጃዎችን እንልካለን።")}</p>
            )}
          </div>
        </div>

        <div className="mt-10 border-t border-white/15 pt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-white/55">
          <p>© {new Date().getFullYear()} {t("Ethio Hospital Telemedicine. All rights reserved.", "ኢትዮ ሆስፒታል ቴሌሜዲሲን።")}</p>
          <p>{t("Addis Ababa, Ethiopia", "አዲስ አበባ፣ ኢትዮጵያ")}</p>
        </div>
      </div>
    </footer>
  )
}
