"use client"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { LogIn, Menu, Stethoscope, X } from "lucide-react"
import ThemeToggle from "@/components/ThemeToggle"
import LanguageToggle from "@/components/LanguageToggle"
import { useLang } from "@/lib/useLang"

export default function NavBar() {
  const [open, setOpen] = useState(false)
  const { t } = useLang()
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  const itemClass =
    "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-ink/80 hover:bg-tile hover:text-ink transition-colors"

  return (
    <header className="relative z-40 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] md:px-6 md:pt-6">
      <nav className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-full bg-primary shrink-0" />
          <span className="font-serif font-bold text-base md:text-lg tracking-tight whitespace-nowrap">
            Ethio Telemedicine
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-6 text-sm">
          <Link href="/doctors" className="hover:text-primary transition-colors whitespace-nowrap">{t("Our Doctors", "ሐኪሞቻችን")}</Link>
          <Link href="/login" className="hover:text-primary transition-colors whitespace-nowrap">{t("Log In", "ይግቡ")}</Link>
          <LanguageToggle />
          <ThemeToggle />
          <Link
            href="/signup"
            className="btn-animated bg-primary hover:bg-primary-dark text-white px-6 py-2.5 rounded-full font-medium whitespace-nowrap"
          >
            {t("Sign Up", "ይመዝገቡ")}
          </Link>
        </div>

        <div className="ml-auto md:hidden">
          <LanguageToggle />
        </div>

        <div ref={menuRef} className="relative md:hidden">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="public-menu"
            className="w-11 h-11 flex items-center justify-center rounded-full bg-tile text-ink hover:bg-border transition-colors"
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div
            id="public-menu"
            aria-hidden={!open}
            className={`absolute right-0 top-full mt-2 w-64 card p-2 shadow-lg transition duration-150 origin-top-right ${
              open ? "visible opacity-100 scale-100" : "invisible opacity-0 scale-95"
            }`}
          >
            <Link href="/doctors" onClick={() => setOpen(false)} className={itemClass}>
              <Stethoscope className="w-5 h-5 text-primary" />
              {t("Our Doctors", "ሐኪሞቻችን")}
            </Link>
            <Link href="/login" onClick={() => setOpen(false)} className={itemClass}>
              <LogIn className="w-5 h-5 text-primary" />
              {t("Log In", "ይግቡ")}
            </Link>
            <div className="px-1 pt-1">
              <Link
                href="/signup"
                onClick={() => setOpen(false)}
                className="btn-animated block w-full rounded-full bg-primary hover:bg-primary-dark text-white text-center text-sm font-medium py-3"
              >
                {t("Sign Up", "ይመዝገቡ")}
              </Link>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-border px-3 pt-3 pb-1">
              <span className="text-sm text-ink/70">{t("Theme", "ገጽታ")}</span>
              <ThemeToggle />
            </div>
          </div>
        </div>
      </nav>
    </header>
  )
}