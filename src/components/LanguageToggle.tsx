"use client"
import { useEffect } from "react"
import { setLang, useLang } from "@/lib/useLang"

export default function LanguageToggle() {
  const { lang } = useLang()

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  return (
    <button
      type="button"
      onClick={() => setLang(lang === "am" ? "en" : "am")}
      aria-label={lang === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
      className="btn-animated h-10 min-w-12 shrink-0 rounded-full bg-tile px-3 text-sm font-semibold text-primary hover:bg-border"
    >
      {lang === "am" ? "EN" : "አማ"}
    </button>
  )
}
