"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/AuthProvider"
import { useLang } from "@/lib/useLang"
import AuthSplitLayout from "@/components/AuthSplitLayout"

const fieldInput =
  "w-full rounded-xl border border-border bg-tile/70 px-4 py-3 text-base text-ink transition-colors focus:border-primary focus:bg-surface focus:outline-none"
const fieldLabel = "mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-ink/60"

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
      setError(
        error.message.includes("Invalid login credentials")
          ? t("Incorrect email or password.", "ኢሜይል ወይም የይለፍ ቃል ትክክል አይደለም")
          : error.message
      )
      setSubmitting(false)
    } else {
      router.replace("/")
    }
  }

  return (
    <AuthSplitLayout
      title={t("Welcome back", "እንኳን ደህና መጡ")}
      subtitle={t("Sign in to your Ethio Telemedicine account.", "ወደ ኢትዮ ቴሌሜዲሲን መለያዎ ይግቡ።")}
    >
      <form onSubmit={handleLogin} className="space-y-4">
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
              autoComplete="current-password"
              placeholder={t("Your password", "የይለፍ ቃልዎ")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-border bg-tile/70 py-3 pl-4 pr-12 text-base text-ink transition-colors focus:border-primary focus:bg-surface focus:outline-none"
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
          className="btn-animated flex w-full items-center justify-center gap-2 rounded-xl bg-primary p-3.5 text-sm font-semibold hover:bg-primary-dark disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? t("Signing in...", "በመግባት ላይ...") : t("Sign in", "ይግቡ")}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-ink/60">
        {t("New to Ethio Hospital?", "ለኢትዮ ሆስፒታል አዲስ ነዎት?")}{" "}
        <Link href="/signup" className="font-semibold text-primary hover:underline">
          {t("Create an account", "መለያ ይፍጠሩ")}
        </Link>
      </p>
    </AuthSplitLayout>
  )
}
