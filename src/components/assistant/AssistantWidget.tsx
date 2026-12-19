"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { Bot, ChevronRight, X } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/AuthProvider"
import { setLang, useLang } from "@/lib/useLang"
import GuidedBooking, { type AudioCue, type Step } from "@/components/assistant/GuidedBooking"

const HIDDEN_PREFIXES = ["/call/", "/symptom-check", "/voice-check"]
const WELCOME_KEY = "welcome-popup-seen"
const WELCOME_DELAY_MS = 1500

export default function AssistantWidget() {
  const { role } = useAuth()
  const { lang, t } = useLang()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [popup, setPopup] = useState(false)
  const [attention, setAttention] = useState(true)
  const [speakingCue, setSpeakingCue] = useState<AudioCue | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const stepRef = useRef<Step>("problem")

  const stopAudio = useCallback(() => {
    const audio = audioRef.current
    if (audio) {
      audio.onended = null
      audio.onerror = null
      audio.pause()
      audio.currentTime = 0
    }
    setSpeakingCue(null)
  }, [])

  const playCue = useCallback(
    (cue: AudioCue, onEnded?: () => void, onBlocked?: () => void) => {
      stopAudio()
      const src = `/audio/${cue}-${lang === "en" ? "en" : "am"}.wav`
      const audio = new Audio(src)
      audio.onended = () => {
        setSpeakingCue(null)
        onEnded?.()
      }
      audio.onerror = () => {
        setSpeakingCue(null)
        onBlocked?.()
      }
      audioRef.current = audio
      setSpeakingCue(cue)
      audio.play().catch(() => {
        setSpeakingCue(null)
        onBlocked?.()
      })
    },
    [lang, stopAudio]
  )

  const handleStepChange = useCallback((step: Step) => {
    stepRef.current = step
  }, [])

  useEffect(() => {
    return () => {
      const audio = audioRef.current
      if (audio) {
        audio.onended = null
        audio.onerror = null
        audio.pause()
        audio.currentTime = 0
      }
    }
  }, [])

  useEffect(() => {
    if (role !== "patient") return
    let alive = true
    supabase.rpc("sync_my_profile_from_metadata").then(async () => {
      if (!alive) return
      let stored: string | null = null
      try {
        stored = localStorage.getItem("lang")
      } catch {
        stored = null
      }
      if (stored !== null) return
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user || !alive) return
      const { data } = await supabase.from("profiles").select("language").eq("id", user.id).maybeSingle()
      if (alive && (data?.language === "am" || data?.language === "en")) setLang(data.language)
    })
    return () => {
      alive = false
    }
  }, [role])

  useEffect(() => {
    if (role !== "patient") return
    let alive = true
    let timer: number | undefined
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!alive || !session) return
      const stamp = session.user.last_sign_in_at ?? ""
      let seen = ""
      try {
        seen = localStorage.getItem(WELCOME_KEY) ?? ""
      } catch {
        seen = ""
      }
      if (stamp && seen === stamp) return
      timer = window.setTimeout(() => {
        if (!alive) return
        try {
          localStorage.setItem(WELCOME_KEY, stamp)
        } catch {
          return
        }
        setPopup(true)
      }, WELCOME_DELAY_MS)
    })
    return () => {
      alive = false
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [role])

  if (role !== "patient") return null

  const hidden = HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))
  const guidedActive = open && !hidden

  function openAssistant() {
    setPopup(false)
    setAttention(false)
    setOpen(true)
    if (stepRef.current === "problem") playCue("greeting")
    else if (stepRef.current === "doctors") playCue("doctors")
    else if (stepRef.current === "schedule") playCue("schedule")
  }

  function closeAssistant() {
    stopAudio()
    setOpen(false)
  }

  return (
    <div className={hidden ? "hidden" : ""}>
      {popup && !open && (
        <div className="assistant-popup fixed bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4.75rem)] right-[max(1rem,env(safe-area-inset-right))] z-30 w-[min(20rem,calc(100vw-2rem))]">
          <div className="relative rounded-3xl border border-white/20 bg-gradient-to-br from-[#2c3269] to-[#4a52c4] p-4 pr-10 text-white shadow-2xl">
            <button type="button" onClick={openAssistant} className="flex w-full items-start gap-3 text-left">
              <span className="assistant-fab flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                <Bot className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold leading-snug">
                  {t(
                    "Hello! I am the appointment assistant of Ethio Hospital. If you want any help in booking please click here!",
                    "ሰላም! እኔ የኢትዮ ሆስፒታል የቀጠሮ ረዳት ነኝ\u1362 ቀጠሮ ለመያዝ እርዳታ ከፈለጉ እዚህ ይጫኑ!"
                  )}
                </span>
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-bold">
                  {t("Click here", "እዚህ ይጫኑ")}
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPopup(false)
                setAttention(false)
              }}
              aria-label={t("Dismiss", "ዝጋ")}
              className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-white/70 hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <span className="absolute -bottom-1.5 right-7 h-3 w-3 rotate-45 bg-[#4a52c4]" />
          </div>
        </div>
      )}

      {!open && (
        <button
          type="button"
          onClick={openAssistant}
          aria-label={t("Open assistant", "ረዳቱን ክፈት")}
          className={`assistant-fab ${
            attention ? "assistant-attn" : ""
          } fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-30 flex h-16 w-16 items-center justify-center rounded-full transition-transform hover:scale-105`}
        >
          <Bot className="h-7 w-7" />
          {popup && <span className="absolute -right-0.5 -top-0.5 h-4 w-4 rounded-full border-2 border-white bg-danger" />}
        </button>
      )}

      <section
        aria-label="Ethio assistant"
        aria-hidden={!open}
        className={`${open ? "flex" : "hidden"} fixed inset-0 z-50 h-dvh w-full flex-col overflow-hidden bg-surface pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] md:inset-auto md:bottom-6 md:right-6 md:h-[560px] md:w-[380px] md:rounded-3xl md:border md:border-border md:pt-0 md:pb-0 md:shadow-2xl`}
      >
        <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="assistant-fab flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
              <Bot className="h-4 w-4" />
            </span>
            <h2 className="truncate font-serif text-base font-bold text-ink">
              {t("Booking Assistant", "የቀጠሮ ረዳት")}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeAssistant}
            aria-label={t("Close assistant", "ረዳቱን ዝጋ")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink/70 transition-colors hover:bg-tile hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="min-h-0 flex-1">
          <GuidedBooking
            active={guidedActive}
            speakingCue={speakingCue}
            onPlayCue={playCue}
            onStopAudio={stopAudio}
            onStepChange={handleStepChange}
            onDone={closeAssistant}
          />
        </div>
      </section>
    </div>
  )
}
