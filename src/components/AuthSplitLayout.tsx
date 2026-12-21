"use client"
import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft } from "lucide-react"
import Logo from "@/components/Logo"
import LanguageToggle from "@/components/LanguageToggle"
import ThemeToggle from "@/components/ThemeToggle"
import { useLang } from "@/lib/useLang"

interface Props {
  title: string
  subtitle: string
  children: ReactNode
}

export default function AuthSplitLayout({ title, subtitle, children }: Props) {
  const { t } = useLang()

  return (
    <div className="grid min-h-dvh w-full lg:h-dvh lg:overflow-hidden lg:grid-cols-2">
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-sidebar p-10 xl:p-14 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, #f2894e 0%, transparent 70%)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, #1fa99b 0%, transparent 70%)" }}
        />

        <Link href="/" className="relative z-10 inline-flex items-center gap-3 self-start group">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 border border-white/15 shadow-sm transition-transform group-hover:scale-105">
            <Logo size={28} variant="white" />
          </span>
          <span>
            <span className="block font-serif text-lg font-bold leading-tight tracking-tight">
              {t("Ethio Telemedicine", "ኢትዮ ቴሌሜዲሲን")}
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-white/60">
              {t("Ethio Hospital · Addis Ababa", "ኢትዮ ሆስፒታል · አዲስ አበባ")}
            </span>
          </span>
        </Link>

        <div className="relative z-10 max-w-md space-y-4">
          <h2 className="font-serif text-4xl xl:text-[2.65rem] font-bold leading-[1.15] tracking-tight">
            {t(
              "Every visit, every specialist, every call — in one place.",
              "እያንዳንዱ ቀጠሮ፣ እያንዳንዱ ሐኪም፣ እያንዳንዱ ጥሪ — በአንድ ቦታ።"
            )}
          </h2>
          <p className="text-base leading-relaxed text-white/75">
            {t(
              "Video consultations, Amharic voice booking, appointment schedules, and digital prescriptions. One connected care platform on every device.",
              "የቪዲዮ ምክክር፣ በአማርኛ በድምፅ የሚመራ ቀጠሮ፣ መርሐ ግብሮች እና የመድኃኒት ማዘዣዎች በአንድ የተገናኘ ስርዓት በሁሉም መሳሪያዎች ላይ።"
            )}
          </p>
        </div>

        <p className="relative z-10 text-xs text-white/50">
          © {new Date().getFullYear()} {t("Ethio Hospital Telemedicine", "ኢትዮ ሆስፒታል ቴሌሜዲሲን")}
        </p>
      </aside>

      <div className="flex min-h-dvh lg:h-dvh flex-col overflow-y-auto bg-surface px-5 py-4 sm:px-10 md:px-12">
        <div className="flex items-center justify-between gap-3 shrink-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink/65 transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("Back to home", "ወደ መነሻ ተመለስ")}
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-4">
          <div className="w-full max-w-[430px]">
            <div className="mb-4 flex items-center gap-2.5 lg:hidden">
              <Logo size={30} />
              <span className="font-serif text-base font-bold tracking-tight">
                {t("Ethio Telemedicine", "ኢትዮ ቴሌሜዲሲን")}
              </span>
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-ink">{title}</h1>
            <p className="mt-1 text-sm text-ink/60">{subtitle}</p>

            <div className="mt-5">{children}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
