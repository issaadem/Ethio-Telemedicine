"use client"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Loader2, Mic, Send, Square, Stethoscope, Volume2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { authFetch } from "@/lib/authFetch"
import { useLang } from "@/lib/useLang"
import { addDaysISO, todayInAddis } from "@/lib/ethioDate"
import { fetchAvailableDays, UNAVAILABLE_AM, UNAVAILABLE_EN } from "@/lib/bookingAvailability"
import { timeLabels } from "@/lib/slotTime"
import { saveDraft } from "@/lib/bookingDraft"
import { EMERGENCY_REPLY, looksLikeEmergency } from "@/lib/emergency"
import { DOCTORS_AM, DOCTORS_EN, FINAL_AM, FINAL_EN, GREETING_AM, GREETING_EN, SCHEDULE_AM, SCHEDULE_EN } from "@/lib/voiceScript"
import { specialtyLabel } from "@/lib/specialties"
import { doctorLabel } from "@/lib/doctorName"
import { categoryForSpecialty, doctorTypes, namesForType } from "@/lib/doctorTypes"
import { startWavRecording, type ActiveRecording } from "@/lib/wavRecorder"
import DoctorTypePicker from "@/components/DoctorTypePicker"
import DatePicker from "@/components/DatePicker"
import type { BookingDraft, DoctorCard, SlotsResult } from "@/lib/bookingTypes"

const MAX_RECORD_SECONDS = 30

export type Step = "problem" | "analyzing" | "review" | "doctors" | "schedule" | "redirecting" | "emergency"
export type AudioCue = "greeting" | "doctors" | "schedule" | "confirm"

const inputClass =
  "w-full rounded-xl border border-border bg-surface px-3 py-2 text-base text-ink transition-colors focus:border-primary focus:outline-none"

export default function GuidedBooking({
  active,
  speakingCue = null,
  onPlayCue,
  onStopAudio,
  onStepChange,
  onDone,
}: {
  active: boolean
  speakingCue?: AudioCue | null
  onPlayCue?: (cue: AudioCue, onEnded?: () => void, onBlocked?: () => void) => void
  onStopAudio?: () => void
  onStepChange?: (step: Step) => void
  onDone?: () => void
}) {
  const router = useRouter()
  const { lang, t } = useLang()
  const [step, setStep] = useState<Step>("problem")
  const [text, setText] = useState("")
  const [note, setNote] = useState("")
  const [specialties, setSpecialties] = useState<string[]>([])
  const [typeId, setTypeId] = useState("")
  const [otherName, setOtherName] = useState("")
  const [doctors, setDoctors] = useState<DoctorCard[]>([])
  const [matched, setMatched] = useState(true)
  const [doctor, setDoctor] = useState<DoctorCard | null>(null)
  const [day, setDay] = useState("")
  const [availableDays, setAvailableDays] = useState<Set<string> | null>(null)
  const [daysLoading, setDaysLoading] = useState(false)
  const [slots, setSlots] = useState<SlotsResult | null>(null)
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const recRef = useRef<ActiveRecording | null>(null)
  const tickRef = useRef<number | null>(null)
  const timersRef = useRef<number[]>([])
  const analyzeSeqRef = useRef(0)
  const doctorsSeqRef = useRef(0)
  const daysSeqRef = useRef(0)
  const slotsSeqRef = useRef(0)

  useEffect(() => {
    onStepChange?.(step)
  }, [step, onStepChange])

  useEffect(() => {
    let alive = true
    supabase
      .from("specialties")
      .select("name")
      .then(({ data }) => {
        if (!alive) return
        const names = ((data as { name: string }[] | null) ?? []).map((r) => r.name).filter(Boolean)
        setSpecialties(names)
      })
    return () => {
      alive = false
    }
  }, [])

  function clearTick() {
    if (tickRef.current !== null) {
      window.clearInterval(tickRef.current)
      tickRef.current = null
    }
  }

  useEffect(() => {
    if (active) return
    clearTick()
    recRef.current?.cancel()
    recRef.current = null
    queueMicrotask(() => {
      setRecording(false)
      setSeconds(0)
    })
  }, [active])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((id) => window.clearTimeout(id))
      if (tickRef.current !== null) window.clearInterval(tickRef.current)
      recRef.current?.cancel()
    }
  }, [])

  async function callTool(tool: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
    try {
      const res = await authFetch("/api/booking-tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool, args }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) return { error: typeof data?.error === "string" ? data.error : "The request failed." }
      return (data ?? {}) as Record<string, unknown>
    } catch {
      return { error: "Could not connect." }
    }
  }

  const genericError = t("Sorry, something went wrong. Please try again.", "ይቅርታ\u1363 አልተሳካም\u1362 እባክዎ እንደገና ይሞክሩ\u1362")

  function resetAll() {
    analyzeSeqRef.current += 1
    doctorsSeqRef.current += 1
    daysSeqRef.current += 1
    slotsSeqRef.current += 1
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
    clearTick()
    recRef.current?.cancel()
    recRef.current = null
    setStep("problem")
    setText("")
    setNote("")
    setTypeId("")
    setOtherName("")
    setDoctors([])
    setDoctor(null)
    setDay("")
    setAvailableDays(null)
    setDaysLoading(false)
    setSlots(null)
    setSlotsLoading(false)
    setError("")
    setRecording(false)
    setSeconds(0)
    setBusy(false)
  }

  function applySpecialty(name: string) {
    const category = categoryForSpecialty(name)
    if (category) {
      setTypeId(category.id)
      setOtherName("")
    } else {
      setTypeId("")
      setOtherName(name)
    }
  }

  async function analyze(input: { text?: string; audio?: string }) {
    const seq = ++analyzeSeqRef.current
    setBusy(true)
    setError("")
    setStep("analyzing")
    try {
      const res = await authFetch("/api/analyze-problem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
      if (seq !== analyzeSeqRef.current) return
      const data = await res.json().catch(() => null)
      if (seq !== analyzeSeqRef.current) return

      if (res.ok && data?.emergency === true) {
        setStep("emergency")
        return
      }

      if (res.ok && typeof data?.specialty === "string") {
        const heard = typeof data.transcript === "string" ? data.transcript.trim() : ""
        const words = (input.text ?? heard).trim().slice(0, 500)
        if (input.audio && words.length < 2) {
          setError(t("I could not hear you. Please try again or write your problem.", "ድምፅዎን መስማት አልቻልኩም\u1362 እባክዎ እንደገና ይሞክሩ ወይም ይጻፉ\u1362"))
          setStep("problem")
          return
        }
        setNote(words)
        applySpecialty(data.specialty)
        setStep("review")
        return
      }

      setError(typeof data?.error === "string" ? data.error : genericError)
      setNote((input.text ?? "").trim().slice(0, 500))
      setTypeId("")
      setOtherName("")
      setStep(input.text ? "review" : "problem")
    } catch {
      if (seq !== analyzeSeqRef.current) return
      setError(genericError)
      setNote((input.text ?? "").trim().slice(0, 500))
      setTypeId("")
      setOtherName("")
      setStep(input.text ? "review" : "problem")
    } finally {
      if (seq === analyzeSeqRef.current) setBusy(false)
    }
  }

  function submitText() {
    const value = text.trim()
    if (value.length < 3 || busy) return
    onStopAudio?.()
    if (looksLikeEmergency(value)) {
      setStep("emergency")
      return
    }
    void analyze({ text: value })
  }

  async function startRecord() {
    if (busy || recording) return
    onStopAudio?.()
    setError("")
    try {
      const rec = await startWavRecording(MAX_RECORD_SECONDS, () => {
        void finishRecording()
      })
      recRef.current = rec
      setRecording(true)
      setSeconds(0)
      tickRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    } catch {
      setError(
        t(
          "Microphone access is blocked. Allow it in your browser settings, then try again.",
          "የማይክሮፎን መዳረሻ ተዘግቷል\u1362 በአሳሽዎ ቅንብር ውስጥ ፈቅደው እንደገና ይሞክሩ\u1362"
        )
      )
    }
  }

  async function finishRecording() {
    const rec = recRef.current
    if (!rec) return
    recRef.current = null
    clearTick()
    setRecording(false)
    setSeconds(0)
    const audio = rec.finish()
    await analyze({ audio })
  }

  async function loadDoctors(names: string[]) {
    const seq = ++doctorsSeqRef.current
    setError("")
    setDoctors([])
    setDoctor(null)
    setSlots(null)
    setDay("")
    setAvailableDays(null)
    setStep("doctors")
    const out = await callTool("list_doctors", { specialties: names })
    if (seq !== doctorsSeqRef.current) return
    const list = out.doctors as DoctorCard[] | undefined
    if (out.error || !list) {
      setError(typeof out.error === "string" ? out.error : genericError)
      return
    }
    setDoctors(list)
    setMatched(out.matchedSpecialty === true)
    if (list.length > 0) {
      onPlayCue?.("doctors")
    }
  }

  function chooseTypeDirect(id: string) {
    onStopAudio?.()
    setTypeId(id)
    setOtherName("")
    setNote(text.trim().slice(0, 500))
    void loadDoctors(namesForType(id, specialties))
  }

  function chooseOtherDirect(name: string) {
    onStopAudio?.()
    setOtherName(name)
    setTypeId("")
    setNote(text.trim().slice(0, 500))
    void loadDoctors([name])
  }

  function showDoctorsFromReview() {
    if (typeId) void loadDoctors(namesForType(typeId, specialties))
    else if (otherName) void loadDoctors([otherName])
  }

  async function refreshDoctorDays(doctorId: string) {
    const seq = ++daysSeqRef.current
    setDaysLoading(true)
    const days = await fetchAvailableDays(doctorId)
    if (seq !== daysSeqRef.current) return
    setAvailableDays(days ? new Set(days) : null)
    setDaysLoading(false)
  }

  function pickDoctor(d: DoctorCard) {
    setDoctor(d)
    setSlots(null)
    setDay("")
    setAvailableDays(null)
    setError("")
    setStep("schedule")
    onPlayCue?.("schedule")
    void refreshDoctorDays(d.id)
  }

  async function pickDay(date: string, doctorId: string) {
    const seq = ++slotsSeqRef.current
    setDay(date)
    setError("")
    if (availableDays !== null && !availableDays.has(date)) {
      setSlotsLoading(false)
      setSlots({ doctorId, date, options: [] })
      return
    }
    setSlotsLoading(true)
    const out = await callTool("get_slots", { doctor_id: doctorId, date })
    if (seq !== slotsSeqRef.current) return
    const result = out.result as SlotsResult | undefined
    if (out.error || !result) {
      setError(typeof out.error === "string" ? out.error : genericError)
      setSlots(null)
    } else {
      setSlots(result)
    }
    setSlotsLoading(false)
  }

  async function pickTime(at: string) {
    if (!doctor || busy) return
    setBusy(true)
    setError("")
    const wanted = typeId ? (doctorTypes.find((x) => x.id === typeId)?.en ?? "") : otherName
    const reason = note.trim().length >= 3 ? note.trim() : `Doctor type requested: ${wanted || doctor.specialty}`
    const out = await callTool("prepare_booking", { doctor_id: doctor.id, slot_at: at, reason })
    const draft = out.draft as BookingDraft | undefined
    if (out.error || !draft) {
      setError(t(UNAVAILABLE_EN, UNAVAILABLE_AM))
      setBusy(false)
      void refreshDoctorDays(doctor.id)
      if (day) void pickDay(day, doctor.id)
      return
    }
    saveDraft({
      doctorId: draft.doctorId,
      doctorName: draft.doctorName,
      specialty: draft.specialty,
      slotAt: draft.slotAt,
      reason: draft.reason,
    })
    setStep("redirecting")
    setBusy(false)
    let navigated = false
    const goToConfirm = () => {
      if (navigated) return
      navigated = true
      resetAll()
      onDone?.()
      router.push("/book")
    }
    const fallbackId = window.setTimeout(goToConfirm, 9000)
    timersRef.current.push(fallbackId)

    if (onPlayCue) {
      onPlayCue(
        "confirm",
        () => {
          window.clearTimeout(fallbackId)
          goToConfirm()
        },
        () => {
          timersRef.current.push(
            window.setTimeout(() => {
              window.clearTimeout(fallbackId)
              goToConfirm()
            }, 2400)
          )
        }
      )
    } else {
      timersRef.current.push(
        window.setTimeout(() => {
          window.clearTimeout(fallbackId)
          goToConfirm()
        }, 2400)
      )
    }
  }

  function goBack() {
    onStopAudio?.()
    setError("")
    if (step === "problem") {
      onDone?.()
    } else if (step === "analyzing") {
      analyzeSeqRef.current += 1
      setBusy(false)
      setStep("problem")
    } else if (step === "review" || step === "emergency") {
      setStep("problem")
    } else if (step === "doctors") {
      doctorsSeqRef.current += 1
      setStep(note || text ? "review" : "problem")
    } else if (step === "schedule") {
      daysSeqRef.current += 1
      slotsSeqRef.current += 1
      setStep(doctors.length > 0 ? "doctors" : "problem")
    } else if (step === "redirecting") {
      timersRef.current.forEach((id) => window.clearTimeout(id))
      timersRef.current = []
      setStep("schedule")
    }
  }

  const greeting = t(GREETING_EN, GREETING_AM)
  const doctorsPrompt = t(DOCTORS_EN, DOCTORS_AM)
  const schedulePrompt = t(SCHEDULE_EN, SCHEDULE_AM)
  const finalPrompt = t(FINAL_EN, FINAL_AM)
  const today = todayInAddis()
  const maxDate = addDaysISO(today, 30)
  const noDaysAtAll = availableDays !== null && availableDays.size === 0
  const noSlotsOnDay = !slotsLoading && slots !== null && slots.options.length === 0

  function speakBubble(cue: AudioCue, textValue: string) {
    const activeCue = speakingCue === cue
    return (
      <div className="flex items-start gap-2">
        <div className="max-w-[85%] rounded-2xl bg-tile px-4 py-2.5 text-sm text-ink">{textValue}</div>
        <button
          type="button"
          onClick={() => (activeCue ? onStopAudio?.() : onPlayCue?.(cue))}
          aria-label={activeCue ? t("Stop audio", "ድምፁን አቁም") : t("Listen", "አዳምጡ")}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${
            activeCue ? "bg-primary animate-pulse" : "bg-tile text-primary hover:bg-border"
          }`}
        >
          <Volume2 className="h-4 w-4" />
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border/60 bg-surface px-4 py-2">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-tile px-3.5 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("Back", "ተመለስ")}
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}

        {step === "emergency" && (
          <div className="flex flex-col items-center justify-center gap-4 py-6 text-center">
            <p role="alert" className="whitespace-pre-wrap rounded-2xl bg-danger-soft px-4 py-4 text-sm text-danger">
              {EMERGENCY_REPLY}
            </p>
            <button
              type="button"
              onClick={resetAll}
              className="btn-animated rounded-full bg-tile px-6 py-2.5 text-sm font-medium text-ink hover:bg-border"
            >
              {t("Start over", "እንደገና ጀምር")}
            </button>
          </div>
        )}

        {step === "problem" && (
          <div className="space-y-4">
            {speakBubble("greeting", greeting)}

            {recording ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3">
                <span className="flex items-center gap-2 text-sm text-danger">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" />
                  {t("Recording...", "እየቀዳሁ ነው...")} {seconds} {t("s", "ሰከንድ")}
                </span>
                <button
                  type="button"
                  onClick={() => void finishRecording()}
                  className="btn-animated flex items-center gap-2 rounded-full bg-danger px-4 py-2 text-sm font-medium text-white hover:bg-danger-dark"
                >
                  <Square className="h-4 w-4" />
                  {t("Stop", "አቁም")}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={600}
                  rows={3}
                  placeholder={t("Write here...", "እዚህ ይጻፉ...")}
                  className={inputClass}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={submitText}
                    disabled={text.trim().length < 3 || busy}
                    className="btn-animated flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-dark disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {t("Send", "ላክ")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void startRecord()}
                    disabled={busy}
                    className="btn-animated flex flex-1 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 text-sm font-medium hover:border-primary disabled:opacity-50"
                  >
                    <Mic className="h-4 w-4 text-primary" />
                    {t("Speak", "በድምፅ ይናገሩ")}
                  </button>
                </div>
              </div>
            )}

            {specialties.length > 0 && !recording && (
              <div>
                <p className="mb-2 text-xs font-medium text-ink/60">
                  {t("Or choose what you need", "ወይም የሚፈልጉትን ይምረጡ")}
                </p>
                <DoctorTypePicker
                  specialties={specialties}
                  selectedId=""
                  selectedOther=""
                  onPickType={chooseTypeDirect}
                  onPickOther={chooseOtherDirect}
                  lang={lang}
                />
              </div>
            )}
          </div>
        )}

        {step === "analyzing" && (
          <div className="flex items-center gap-3 rounded-2xl bg-tile px-4 py-4 text-sm">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            {t("Reading your message...", "መልእክትዎን እየተመለከትኩ ነው...")}
          </div>
        )}

        {step === "review" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-surface p-4">
              <p className="mb-1 text-xs font-medium text-ink/60">{t("Your problem", "ችግርዎ")}</p>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                rows={3}
                className={inputClass}
              />
              <p className="mt-1 text-xs text-ink/50">
                {t(
                  "The doctor will read this before accepting your appointment.",
                  "ሐኪሙ ቀጠሮውን ከመቀበሉ በፊት ይህንን ያነባል\u1362"
                )}
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-ink/60">
                {typeId || otherName
                  ? t("This looks right for you. You can change it:", "ይህ ይስማማዎታል ብዬ አስባለሁ\u1362 መቀየር ይችላሉ\u1365")
                  : t("What kind of doctor do you need?", "ምን ዓይነት ሐኪም ያስፈልግዎታል?")}
              </p>
              <DoctorTypePicker
                specialties={specialties}
                selectedId={typeId}
                selectedOther={otherName}
                onPickType={(id) => {
                  setTypeId(id)
                  setOtherName("")
                }}
                onPickOther={(name) => {
                  setOtherName(name)
                  setTypeId("")
                }}
                lang={lang}
              />
            </div>

            <button
              type="button"
              onClick={showDoctorsFromReview}
              disabled={!typeId && !otherName}
              className="btn-animated w-full rounded-full bg-primary py-3 text-sm font-medium text-white hover:bg-primary-dark disabled:opacity-50"
            >
              {t("Show doctors", "ሐኪሞችን አሳይ")}
            </button>
          </div>
        )}

        {step === "doctors" && (
          <div className="space-y-3">
            {doctors.length > 0 && speakBubble("doctors", doctorsPrompt)}
            {!matched && doctors.length > 0 && (
              <p className="text-xs text-ink/60">
                {t(
                  "No doctor of this type was found, so all doctors are shown.",
                  "ለዚህ የሐኪም ዓይነት ሐኪም አልተገኘም\u1362 ሁሉንም ሐኪሞች አሳይቻለሁ\u1362"
                )}
              </p>
            )}
            {doctors.length === 0 && !error && (
              <p className="flex items-center gap-2 text-sm text-ink/60">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("Loading doctors...", "ሐኪሞችን እየፈለግኩ ነው...")}
              </p>
            )}
            {doctors.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => pickDoctor(d)}
                className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-3 text-left transition-colors hover:border-primary"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile">
                  <Stethoscope className="h-5 w-5 text-primary" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{doctorLabel(d.name, lang)}</span>
                  <span className="block truncate text-xs text-primary">{specialtyLabel(d.specialty, lang)}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {step === "schedule" && doctor && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-2xl border border-primary bg-surface px-3 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile">
                <Stethoscope className="h-5 w-5 text-primary" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{doctorLabel(doctor.name, lang)}</span>
                <span className="block truncate text-xs text-primary">{specialtyLabel(doctor.specialty, lang)}</span>
              </span>
            </div>

            {speakBubble("schedule", schedulePrompt)}

            <div>
              <p className="mb-2 text-xs font-medium text-ink/60">{t("Choose a day", "ቀን ይምረጡ")}</p>
              <DatePicker
                key={doctor.id}
                inline
                value={day}
                min={today}
                max={maxDate}
                availableDates={availableDays}
                availabilityLoading={daysLoading}
                onChange={(d) => void pickDay(d, doctor.id)}
              />
            </div>

            {slotsLoading && (
              <p className="flex items-center gap-2 text-sm text-ink/60">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("Checking free times...", "ነጻ ሰዓቶችን እየፈለግኩ ነው...")}
              </p>
            )}

            {(noDaysAtAll || noSlotsOnDay) && (
              <div role="status" className="space-y-2 rounded-2xl border border-accent/40 bg-peach/60 p-3.5 text-sm text-ink">
                <p>{t(UNAVAILABLE_EN, UNAVAILABLE_AM)}</p>
                {doctors.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onStopAudio?.()
                      setError("")
                      setStep("doctors")
                    }}
                    className="font-semibold text-primary hover:underline"
                  >
                    {t("Choose another doctor", "ሌላ ሐኪም ይምረጡ")}
                  </button>
                )}
              </div>
            )}

            {!slotsLoading && slots && slots.options.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-ink/60">{t("Choose a time", "ሰዓት ይምረጡ")}</p>
                <div className="grid grid-cols-3 gap-2">
                  {slots.options.slice(0, 24).map((o) => {
                    const label = timeLabels(o.at, lang)
                    return (
                      <button
                        key={o.at}
                        type="button"
                        onClick={() => void pickTime(o.at)}
                        disabled={busy}
                        className="rounded-xl border border-border bg-surface px-1 py-2 text-center transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
                      >
                        <span className="block text-sm font-medium">{label.primary}</span>
                        {label.secondary && <span className="block text-[11px] text-ink/50">({label.secondary})</span>}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {step === "redirecting" && (
          <div className="space-y-3">
            {speakBubble("confirm", finalPrompt)}
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-tile px-4 py-3 text-sm">
              <span className="flex items-center gap-2 text-ink/70">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                {t("Taking you to confirmation...", "ወደ ማረጋገጫ እየወሰድኩዎት ነው...")}
              </span>
              <button
                type="button"
                onClick={() => {
                  resetAll()
                  onDone?.()
                  router.push("/book")
                }}
                className="shrink-0 font-semibold text-primary hover:underline"
              >
                {t("Continue", "ቀጥል")}
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="px-4 pb-2 text-xs text-ink/50">
        {t(
          "This assistant does not give a diagnosis. In an emergency, go to the nearest hospital.",
          "ይህ ረዳት ምርመራ አይሰጥም\u1362 አስቸኳይ ሁኔታ ከሆነ ወደ ቅርብ ሆስፒታል ይሂዱ\u1362"
        )}
      </p>
    </div>
  )
}