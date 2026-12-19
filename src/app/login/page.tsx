"use client"
import Logo from "@/components/Logo"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/AuthProvider"
import { useLang } from "@/lib/useLang"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const router = useRouter()
  const { t } = useLang()
  const { loading: authLoading, role } = useAuth()

  useEffect(() => {
    if (!authLoading && role) {
      router.replace("/")
    }
  }, [authLoading, role, router])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSubmitting(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError(error.message.includes("Invalid login credentials") ? t("Incorrect email or password.", "ኢሜይል ወይም የይለፍ ቃል ትክክል አይደለም") : error.message)
      setSubmitting(false)
    } else {
      router.replace("/")
    }
  }

  return (
    <div className="flex min-h-[calc(100dvh-6rem)] items-center justify-center px-4 py-8">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <div className="mb-6 text-center">
          <Logo size={64} alt="Ethio Telemedicine" className="mx-auto mb-4 block" />
          <h1 className="mb-1 text-2xl font-bold">{t("Welcome back", "እንኳን ደህና መጡ")}</h1>
          <p className="text-sm text-ink/60">{t("Log in to your Ethio Telemedicine account", "ወደ ኢትዮ ቴሌሜዲሲን መለያዎ ይግቡ")}</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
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
                autoComplete="current-password"
                placeholder={t("Your password", "የይለፍ ቃልዎ")}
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
            {submitting ? t("Logging in...", "በመግባት ላይ...") : t("Log In", "ይግቡ")}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-ink/60">
          {t("New to Ethio Hospital?", "ለኢትዮ ሆስፒታል አዲስ ነዎት?")}{" "}
          <Link href="/signup" className="font-medium text-primary hover:underline">{t("Create an account", "መለያ ይፍጠሩ")}</Link>
        </p>
      </div>
    </div>
  )
}