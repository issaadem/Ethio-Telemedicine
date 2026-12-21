"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/AuthProvider"
import { setLang, useLang } from "@/lib/useLang"
import { normalizeEthiopianPhone } from "@/lib/phone"
import AuthSplitLayout from "@/components/AuthSplitLayout"

const fieldInput =
  "w-full rounded-xl border border-border bg-tile/70 px-3.5 py-2.5 text-sm sm:text-base text-ink transition-colors focus:border-primary focus:bg-surface focus:outline-none"
const fieldLabel = "mb-1 block text-[11px] font-bold uppercase tracking-wider text-ink/60"

export default function SignupPage() {
  const { lang, t } = useLang()
  const [fullName, setFullName] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const router = useRouter()
  const { loading: authLoading, role } = useAuth()

  useEffect(() => {
    if (!authLoading && role) {
      router.replace("/")
    }
  }, [authLoading, role, router])

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    const normalized = normalizeEthiopianPhone(phone)
    if (!normalized) {
      setError(
        t(
          "Enter a valid phone number, for example 9XX XXX XXX. A 0 at the start is fine.",
          "ትክክለኛ ስልክ ቁጥር ያስገቡ\u1362 ለምሳሌ 9XX XXX XXX\u1362 በ0 ቢጀምር ችግር የለውም\u1362"
        )
      )
      return
    }
    setSubmitting(true)
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName.trim(), role: "patient", phone: normalized, language: lang } },
    })
    if (error) {
      setError(error.message)
      setSubmitting(false)
      return
    }

    if (data.session) {
      router.replace("/")
      return
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    if (!signInError) {
      router.replace("/")
      return
    }

    setError(
      signInError.message.toLowerCase().includes("email not confirmed")
        ? t(
            "Email verification is still enabled in Supabase. Please confirm your email or disable 'Confirm email' in your Supabase Auth settings.",
            "የኢሜይል ማረጋገጫ በSupabase ላይ ገና አልተዘጋም። እባክዎ ኢሜይልዎን ያረጋግጡ ወይም በSupabase ቅንብር ውስጥ 'Confirm email' የሚለውን ያጥፉ።"
          )
        : signInError.message
    )
    setSubmitting(false)
  }

  return (
    <AuthSplitLayout
      title={t("Create your account", "አካውንት ይክፈቱ")}
      subtitle={t("Book and manage your Ethio Hospital care online.", "የኢትዮ ሆስፒታል ቀጠሮዎን በኢንተርኔት ይያዙና ይከታተሉ።")}
    >
      <form onSubmit={handleSignup} className="space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-tile/50 px-3.5 py-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink/60">
            {t("Preferred language", "ቋንቋ")}
          </span>
          <div className="inline-flex rounded-lg bg-surface p-0.5 border border-border/60">
            {(
              [
                ["am", "አማርኛ"],
                ["en", "English"],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  lang === code ? "bg-primary" : "text-ink/70 hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="fullName" className={fieldLabel}>
              {t("Full name", "ሙሉ ስም")}
            </label>
            <input
              id="fullName"
              type="text"
              autoComplete="name"
              placeholder={t("Your full name", "ሙሉ ስምዎ")}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={fieldInput}
              required
            />
          </div>

          <div>
            <label htmlFor="phone" className={fieldLabel}>
              {t("Phone number", "ስልክ ቁጥር")}
            </label>
            <div className="flex rounded-xl border border-border bg-tile/70 transition-colors focus-within:border-primary focus-within:bg-surface">
              <span className="flex items-center rounded-l-xl border-r border-border/60 px-2.5 text-xs font-bold text-ink/70">
                +251
              </span>
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="9XX XXX XXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, "").slice(0, 16))}
                onBlur={() => {
                  const normalized = normalizeEthiopianPhone(phone)
                  if (normalized) setPhone(normalized.slice(4))
                }}
                className="min-w-0 flex-1 rounded-r-xl bg-transparent px-2.5 py-2.5 text-sm sm:text-base text-ink focus:outline-none"
                required
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="email" className={fieldLabel}>
            {t("Email", "ኢሜይል")}
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={fieldInput}
            required
          />
        </div>

        <div>
          <label htmlFor="password" className={fieldLabel}>
            {t("Password", "የይለፍ ቃል")}
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder={t("Choose a password", "የይለፍ ቃል ይምረጡ")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-border bg-tile/70 py-2.5 pl-3.5 pr-11 text-sm sm:text-base text-ink transition-colors focus:border-primary focus:bg-surface focus:outline-none"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? t("Hide password", "የይለፍ ቃል ደብቅ") : t("Show password", "የይለፍ ቃል አሳይ")}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink/50 hover:text-ink"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-xs sm:text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="btn-animated flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold hover:bg-primary-dark disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? t("Creating account...", "አካውንት እየተከፈተ ነው...") : t("Create account", "ተመዝገብ")}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-ink/60">
        {t("Already have an account?", "አካውንት አለዎት?")}{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          {t("Sign in", "ይግቡ")}
        </Link>
      </p>
    </AuthSplitLayout>
  )
}
