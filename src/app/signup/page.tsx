"use client"
import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useLang } from "@/lib/useLang"

export default function SignupPage() {
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const router = useRouter()
  const { t } = useLang()

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSubmitting(true)
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, role: "patient" } },
    })
    if (error) {
      setError(error.message)
      setSubmitting(false)
    } else {
      router.push("/login")
    }
  }

  return (
    <div className="flex min-h-[calc(100dvh-6rem)] items-center justify-center px-4 py-8">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-4 block h-12 w-12 rounded-full bg-primary" />
          <h1 className="mb-1 text-2xl font-bold">{t("Create your account", "መለያዎን ይፍጠሩ")}</h1>
          <p className="text-sm text-ink/60">{t("Book and manage your Ethio Hospital care online", "የኢትዮ ሆስፒታል ሕክምናዎን በኦንላይን ይያዙና ያስተዳድሩ")}</p>
        </div>
        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <label htmlFor="fullName" className="mb-1.5 block text-sm font-medium">{t("Full name", "ሙሉ ስም")}</label>
            <input
              id="fullName"
              type="text"
              autoComplete="name"
              placeholder={t("Your full name", "ሙሉ ስምዎ")}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-ink transition-colors focus:border-primary focus:outline-none"
              required
            />
          </div>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium">{t("Email", "ኢሜይል")}</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-ink transition-colors focus:border-primary focus:outline-none"
              required
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium">{t("Password", "የይለፍ ቃል")}</label>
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
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="btn-animated flex w-full items-center justify-center gap-2 rounded-full bg-primary p-3.5 font-medium text-white hover:bg-primary-dark disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? t("Creating account...", "መለያ እየተፈጠረ ነው...") : t("Sign Up", "ይመዝገቡ")}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-ink/60">
          {t("Already have an account?", "መለያ አለዎት?")}{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">{t("Log in", "ይግቡ")}</Link>
        </p>
      </div>
    </div>
  )
}