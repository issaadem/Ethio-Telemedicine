"use client"
import Logo from "@/components/Logo"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { HelpCircle, Home, LogIn, Menu, MessageSquareHeart, Sparkles, Stethoscope, X } from "lucide-react"
import ThemeToggle from "@/components/ThemeToggle"
import LanguageToggle from "@/components/LanguageToggle"
import { useLang } from "@/lib/useLang"

export default function NavBar() {
  const [open, setOpen] = useState(false)
  const { t } = useLang()
  const pathname = usePathname()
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

  function handleAnchorClick(e: React.MouseEvent<HTMLAnchorElement>, sectionId?: string) {
    setOpen(false)
    if (pathname !== "/") return
    e.preventDefault()
    if (!sectionId) {
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    const target = document.getElementById(sectionId)
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }

  const navLinks = [
    { href: "/", id: undefined, label: t("Home", "መነሻ"), icon: Home },
    { href: "/#specialties", id: "specialties", label: t("Specialties", "ስፔሻሊቲዎች"), icon: Stethoscope },
    { href: "/#how-it-works", id: "how-it-works", label: t("How It Works", "አሰራሩ"), icon: Sparkles },
    { href: "/#stories", id: "stories", label: t("Stories", "ታሪኮች"), icon: MessageSquareHeart },
    { href: "/#faq", id: "faq", label: t("FAQ", "ጥያቄዎች"), icon: HelpCircle },
  ]

  const itemClass =
    "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-ink/80 hover:bg-tile hover:text-ink transition-colors"

  return (
    <header className="sticky top-0 z-40 bg-bg/85 backdrop-blur-md border-b border-border/50 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-2.5 md:px-6 md:py-3.5">
      <nav className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        <Link
          href="/"
          onClick={(e) => handleAnchorClick(e, undefined)}
          className="flex items-center gap-2 min-w-0 group"
        >
          <span className="transition-transform duration-200 group-hover:scale-105 shrink-0">
            <Logo size={32} />
          </span>
          <span className="font-serif font-bold text-sm sm:text-base md:text-lg tracking-tight truncate">
            {t("Ethio Telemedicine", "ኢትዮ ቴሌሜዲሲን")}
          </span>
        </Link>

        <div className="hidden lg:flex items-center gap-7 text-sm font-medium text-ink/75">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={(e) => handleAnchorClick(e, link.id)}
              className="relative py-1 hover:text-primary transition-colors whitespace-nowrap after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-0 after:bg-accent after:transition-all after:duration-200 hover:after:w-full"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3 text-sm shrink-0">
          <LanguageToggle />
          <ThemeToggle />
          <Link href="/login" className="px-3 py-2 font-medium text-ink/80 hover:text-primary transition-colors whitespace-nowrap">
            {t("Sign In", "ይግቡ")}
          </Link>
          <Link
            href="/signup"
            className="btn-animated bg-accent hover:bg-accent-dark text-on-accent px-6 py-2.5 rounded-full font-semibold whitespace-nowrap"
          >
            {t("Get Started", "ይጀምሩ")}
          </Link>
        </div>

        <div className="ml-auto md:hidden shrink-0">
          <LanguageToggle />
        </div>

        <div ref={menuRef} className="relative md:hidden shrink-0">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="public-menu"
            className="w-10 h-10 flex items-center justify-center rounded-full bg-tile text-ink hover:bg-border transition-colors"
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div
            id="public-menu"
            aria-hidden={!open}
            className={`absolute right-0 top-full mt-2 w-64 card p-2 shadow-xl transition duration-150 origin-top-right ${
              open ? "visible opacity-100 scale-100" : "invisible opacity-0 scale-95"
            }`}
          >
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={(e) => handleAnchorClick(e, link.id)}
                className={itemClass}
              >
                <link.icon className="w-4 h-4 text-primary" />
                {link.label}
              </Link>
            ))}
            <Link href="/login" onClick={() => setOpen(false)} className={itemClass}>
              <LogIn className="w-4 h-4 text-primary" />
              {t("Sign In", "ይግቡ")}
            </Link>
            <div className="px-1 pt-1">
              <Link
                href="/signup"
                onClick={() => setOpen(false)}
                className="btn-animated block w-full rounded-full bg-accent hover:bg-accent-dark text-on-accent text-center text-sm font-semibold py-3"
              >
                {t("Get Started", "ይጀምሩ")}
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
