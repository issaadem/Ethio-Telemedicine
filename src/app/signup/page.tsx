"use client"
import Logo from "@/components/Logo"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/AuthProvider"
import { setLang, useLang } from "@/lib/useLang"
import { normalizeEthiopianPhone } from "@/lib/phone"

const inputClass =
  "w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-ink transition-colors focus:border-primary focus:outline-none"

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
    <div className="flex min-h-[calc(100dvh-6rem)] items-center justify-center px-4 py-8">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <div className="mb-6 text-center">
          <Logo size={64} alt="" className="mx-auto mb-4 block" />
          <h1 className="mb-1 text-2xl font-bold">{t("Create your account", "አካውንት ይክፈቱ")}</h1>
          <p className="text-sm text-ink/60">
            {t(
              "Book and manage your Ethio Hospital care online",
              "የኢትዮ ሆስፒታል ቀጠሮዎን በኢንተርኔት ይያዙና ይከታተሉ\u1362"
            )}
          </p>
        </div>

        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <span className="mb-1.5 block text-sm font-medium">{t("Language", "ቋንቋ")}</span>
            <div className="grid grid-cols-2 gap-2">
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
                  className={`rounded-xl border px-4 py-3 text-base font-medium transition-colors ${
                    lang === code ? "border-primary bg-primary text-white" : "border-border bg-surface hover:border-primary"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="fullName" className="mb-1.5 block text-sm font-medium">
              {t("Full name", "ሙሉ ስም")}
            </label>
            <input
              id="fullName"
              type="text"
              autoComplete="name"
              placeholder={t("Your full name", "ሙሉ ስምዎን ያስገቡ")}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
              required
            />
          </div>

          <div>
            <label htmlFor="phone" className="mb-1.5 block text-sm font-medium">
              {t("Phone number", "ስልክ ቁጥር")}
            </label>
            <div className="flex rounded-xl border border-border bg-surface transition-colors focus-within:border-primary">
              <span className="flex items-center rounded-l-xl bg-tile px-3 text-base font-medium text-ink/70">+251</span>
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
                className="min-w-0 flex-1 rounded-r-xl bg-transparent px-3 py-3 text-base text-ink focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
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
              className={inputClass}
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium">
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
                className="w-full rounded-xl border border-border bg-surface py-3 pl-4 pr-12 text-base text-ink transition-colors focus:border-primary focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? t("Hide password", "የይለፍ ቃል ደብቅ") : t("Show password", "የይለፍ ቃል አሳይ")}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-ink/50 hover:text-ink"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-animated flex w-full items-center justify-center gap-2 rounded-full bg-primary p-3.5 font-medium text-white hover:bg-primary-dark disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? t("Creating account...", "አካውንት እየተከፈተ ነው...") : t("Sign Up", "ተመዝገብ")}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-ink/60">
          {t("Already have an account?", "አካውንት አለዎት?")}{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            {t("Log in", "ይግቡ")}
          </Link>
        </p>
      </div>
    </div>
  )
}