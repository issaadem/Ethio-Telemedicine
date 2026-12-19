"use client"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  GoogleGenAI,
  type FunctionCall,
  type FunctionResponse,
  type LiveConnectConfig,
  type LiveServerMessage,
  type Session,
} from "@google/genai"
import { Loader2, Mic, MicOff, PhoneOff, Stethoscope } from "lucide-react"
import { authFetch } from "@/lib/authFetch"
import type { Lang } from "@/lib/useLang"
import { dayChips } from "@/lib/dayLabels"
import { ethiopianTime, standardTime12, timeLabels } from "@/lib/slotTime"
import { saveDraft } from "@/lib/bookingDraft"
import { specialtyLabel } from "@/lib/specialties"
import { doctorLabel } from "@/lib/doctorName"
import { EMERGENCY_REPLY, looksLikeEmergency } from "@/lib/emergency"
import { FINAL_AM, FINAL_EN, GREETING_AM, LANGUAGE_REMINDER } from "@/lib/voiceScript"
import { arrayBufferToBase64, downsampleTo16k, floatTo16BitPCM, playPcmChunk } from "@/lib/liveAudio"
import type { DoctorCard, SlotsResult } from "@/lib/bookingTypes"

const MAX_VOICE_SECONDS = 300
const REDIRECT_FALLBACK_MS = 12000

type Status = "idle" | "connecting" | "active" | "error" | "denied" | "limit" | "emergency"

interface Resources {
  session: Session | null
  stream: MediaStream | null
  audioContext: AudioContext | null
  processor: ScriptProcessorNode | null
  source: MediaStreamAudioSourceNode | null
  timer: number | null
  nextPlayTime: number
  micEnabled: boolean
}

interface Flow {
  reason: string
  doctors: DoctorCard[]
  doctor: DoctorCard | null
  finalizing: boolean
  pendingRedirect: boolean
  finalSpeechStarted: boolean
  redirected: boolean
  heard: string
  caption: string
  captionDone: boolean
}

interface PreparedDraft {
  doctorId: string
  doctorName: string
  specialty: string
  slotAt: string
  reason: string
}

function newFlow(): Flow {
  return {
    reason: "",
    doctors: [],
    doctor: null,
    finalizing: false,
    pendingRedirect: false,
    finalSpeechStarted: false,
    redirected: false,
    heard: "",
    caption: "",
    captionDone: false,
  }
}

function release(res: Resources) {
  if (res.timer !== null) {
    window.clearTimeout(res.timer)
    res.timer = null
  }
  if (res.processor) {
    res.processor.onaudioprocess = null
    res.processor.disconnect()
    res.processor = null
  }
  if (res.source) {
    res.source.disconnect()
    res.source = null
  }
  if (res.stream) {
    res.stream.getTracks().forEach((track) => track.stop())
    res.stream = null
  }
  if (res.audioContext) {
    res.audioContext.close().catch(() => undefined)
    res.audioContext = null
  }
  const session = res.session
  res.session = null
  if (session) {
    try {
      session.close()
    } catch {
      return
    }
  }
}

export default function VoiceBooking({ onDone }: { onDone?: () => void }) {
  const router = useRouter()
  const [lang, setLangState] = useState<Lang>("am")
  const langRef = useRef<Lang>("am")
  const [status, setStatus] = useState<Status>("idle")
  const [micEnabled, setMicEnabled] = useState(true)
  const [caption, setCaption] = useState("")
  const [problem, setProblem] = useState("")
  const [doctors, setDoctors] = useState<DoctorCard[]>([])
  const [doctor, setDoctor] = useState<DoctorCard | null>(null)
  const [slots, setSlots] = useState<SlotsResult | null>(null)
  const [redirecting, setRedirecting] = useState(false)
  const resRef = useRef<Resources>({
    session: null,
    stream: null,
    audioContext: null,
    processor: null,
    source: null,
    timer: null,
    nextPlayTime: 0,
    micEnabled: true,
  })
  const flowRef = useRef<Flow>(newFlow())
  const timersRef = useRef<number[]>([])

  const t = (en: string, am: string) => (lang === "am" ? am : en)

  useEffect(() => {
    const res = resRef.current
    const timers = timersRef.current
    return () => {
      timers.forEach((id) => window.clearTimeout(id))
      release(res)
    }
  }, [])

  function setConvLang(next: Lang) {
    langRef.current = next
    setLangState(next)
  }

  function finalInstruction() {
    const line = langRef.current === "am" ? FINAL_AM : FINAL_EN
    return `Say exactly this sentence, word for word, and nothing else: "${line}" Do not say that the appointment is booked or paid.`
  }

  function sendText(text: string) {
    resRef.current.session?.sendRealtimeInput({ text: text + LANGUAGE_REMINDER })
  }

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

  function tryRedirect(force: boolean) {
    const res = resRef.current
    const flow = flowRef.current
    if (!flow.pendingRedirect || flow.redirected) return
    if (!force && !flow.finalSpeechStarted) return
    const ctx = res.audioContext
    const remaining = ctx ? Math.max(0, res.nextPlayTime - ctx.currentTime) : 0
    if (remaining > 0.2 && !force) {
      timersRef.current.push(window.setTimeout(() => tryRedirect(false), remaining * 1000 + 300))
      return
    }
    flow.redirected = true
    release(res)
    onDone?.()
    router.push("/book")
  }

  function saveProblem(raw: unknown): Record<string, unknown> {
    const text = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, 500) : ""
    if (text.length < 3) return { error: "The problem text is empty. Ask the patient again." }
    flowRef.current.reason = text
    setProblem(text)
    return { ok: true }
  }

  async function listDoctorsTool(specialty: unknown): Promise<Record<string, unknown>> {
    const out = await callTool("list_doctors", { specialty: typeof specialty === "string" ? specialty : "" })
    const list = out.doctors as DoctorCard[] | undefined
    if (out.error || !list) return { error: typeof out.error === "string" ? out.error : "Could not load the doctors." }
    const flow = flowRef.current
    flow.doctors = list
    flow.doctor = null
    setDoctors(list)
    setDoctor(null)
    setSlots(null)
    return {
      note: "The doctors are now shown on the screen. Do not say their names. Tell the patient to select a doctor from the list.",
      matched_specialty: out.matchedSpecialty === true,
      doctors: list.map((d) => ({ doctor_id: d.id, name: d.name, specialty: d.specialty })),
    }
  }

  function chooseDoctor(id: string): Record<string, unknown> {
    const flow = flowRef.current
    const found = flow.doctors.find((d) => d.id === id)
    if (!found) return { error: "Unknown doctor_id. Use an id returned by list_doctors." }
    flow.doctor = found
    setDoctor(found)
    setDoctors([])
    setSlots(null)
    return { ok: true, name: found.name, specialty: found.specialty }
  }

  async function showTimes(date: string): Promise<Record<string, unknown>> {
    const flow = flowRef.current
    if (!flow.doctor) return { error: "No doctor is chosen yet." }
    const out = await callTool("get_slots", { doctor_id: flow.doctor.id, date })
    const result = out.result as SlotsResult | undefined
    if (out.error || !result) return { error: typeof out.error === "string" ? out.error : "Could not read the schedule." }
    setSlots(result)
    return {
      date,
      count: result.options.length,
      note: "Say two or three times using ethiopian_time exactly as written, or standard_time if the conversation is in English. Never convert times yourself.",
      free_times: result.options.map((o) => ({
        slot_at: o.at,
        ethiopian_time: ethiopianTime(o.at),
        standard_time: standardTime12(o.at),
      })),
    }
  }

  async function finalize(slotAt: string): Promise<Record<string, unknown>> {
    const flow = flowRef.current
    if (flow.finalizing || flow.pendingRedirect) return { error: "The booking is already being prepared." }
    if (!flow.doctor) return { error: "No doctor is chosen yet." }
    if (flow.reason.length < 3) return { error: "The problem was not saved yet. Ask the patient what the problem is first." }
    flow.finalizing = true
    const out = await callTool("prepare_booking", {
      doctor_id: flow.doctor.id,
      slot_at: slotAt,
      reason: flow.reason,
    })
    const draft = out.draft as PreparedDraft | undefined
    if (out.error || !draft) {
      flow.finalizing = false
      return { error: typeof out.error === "string" ? out.error : "That time is not available. Offer other times." }
    }
    saveDraft({
      doctorId: draft.doctorId,
      doctorName: draft.doctorName,
      specialty: draft.specialty,
      slotAt: draft.slotAt,
      reason: draft.reason,
    })
    flow.pendingRedirect = true
    setRedirecting(true)
    timersRef.current.push(window.setTimeout(() => tryRedirect(true), REDIRECT_FALLBACK_MS))
    if (!resRef.current.session) tryRedirect(true)
    return { ok: true, message: finalInstruction() }
  }

  async function runTool(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (name === "save_problem") return saveProblem(args.problem)
    if (name === "list_doctors") return listDoctorsTool(args.specialty)
    if (name === "choose_doctor") return chooseDoctor(typeof args.doctor_id === "string" ? args.doctor_id : "")
    if (name === "show_times") return showTimes(typeof args.date === "string" ? args.date : "")
    if (name === "choose_time") return finalize(typeof args.slot_at === "string" ? args.slot_at : "")
    return { error: "Unknown tool." }
  }

  async function answerCalls(calls: FunctionCall[]) {
    const responses: FunctionResponse[] = []
    for (const call of calls) {
      let response: Record<string, unknown>
      try {
        response = await runTool(call.name ?? "", call.args ?? {})
      } catch {
        response = { error: "The tool failed. Tell the patient kindly and try again." }
      }
      responses.push({ id: call.id, name: call.name, response })
    }
    resRef.current.session?.sendToolResponse({ functionResponses: responses })
  }

  function triggerEmergency() {
    release(resRef.current)
    flowRef.current.pendingRedirect = false
    setStatus("emergency")
  }

  function handleMessage(message: LiveServerMessage) {
    const res = resRef.current
    const flow = flowRef.current
    const content = message.serverContent

    const parts = content?.modelTurn?.parts ?? []
    for (const part of parts) {
      const data = part.inlineData?.data
      if (data && res.audioContext) {
        if (flow.pendingRedirect) flow.finalSpeechStarted = true
        playPcmChunk(data, res.audioContext, res)
      }
    }

    const heard = content?.inputTranscription?.text
    if (heard) {
      flow.heard = (flow.heard + " " + heard).slice(-400)
      if (looksLikeEmergency(flow.heard)) {
        triggerEmergency()
        return
      }
    }

    const spoken = content?.outputTranscription?.text
    if (spoken) {
      if (flow.captionDone) {
        flow.caption = ""
        flow.captionDone = false
      }
      flow.caption += spoken
      setCaption(flow.caption)
    }

    if (content?.turnComplete) {
      const said = flow.caption
      const latinWords = (said.match(/[A-Za-z]+/g) ?? []).length
      if (langRef.current === "am" && said && !/[\u1200-\u137F]/.test(said) && latinWords >= 3) {
        setConvLang("en")
      }
      flow.captionDone = true
      tryRedirect(false)
    }

    const calls = message.toolCall?.functionCalls
    if (calls && calls.length > 0) void answerCalls(calls)
  }

  function resetFlow() {
    flowRef.current = newFlow()
    setConvLang("am")
    setCaption("")
    setProblem("")
    setDoctors([])
    setDoctor(null)
    setSlots(null)
    setRedirecting(false)
  }

  async function startSession() {
    const res = resRef.current
    release(res)
    resetFlow()
    res.micEnabled = true
    setMicEnabled(true)
    setStatus("connecting")

    try {
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        })
      } catch {
        setStatus("denied")
        return
      }
      res.stream = stream

      const audioContext = new AudioContext({ sampleRate: 24000 })
      if (audioContext.state === "suspended") await audioContext.resume()
      res.audioContext = audioContext
      res.nextPlayTime = audioContext.currentTime

      const tokenRes = await authFetch("/api/voice-booking-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
      if (!tokenRes.ok) throw new Error("token")
      const { token, model, config } = await tokenRes.json()

      const client = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: "v1alpha" } })
      const session = await client.live.connect({
        model,
        config: config as LiveConnectConfig,
        callbacks: {
          onmessage: handleMessage,
          onerror: () => setStatus("error"),
          onclose: () => setStatus((s) => (s === "active" || s === "connecting" ? "idle" : s)),
        },
      })
      res.session = session

      const source = audioContext.createMediaStreamSource(stream)
      const processor = audioContext.createScriptProcessor(4096, 1, 1)
      processor.onaudioprocess = (e) => {
        const assistantIsTalking = audioContext.currentTime < res.nextPlayTime
        if (!res.micEnabled || assistantIsTalking || flowRef.current.pendingRedirect) return
        const pcm16 = floatTo16BitPCM(downsampleTo16k(e.inputBuffer.getChannelData(0), audioContext.sampleRate))
        res.session?.sendRealtimeInput({
          audio: { data: arrayBufferToBase64(pcm16), mimeType: "audio/pcm;rate=16000" },
        })
      }
      source.connect(processor)
      processor.connect(audioContext.destination)
      res.source = source
      res.processor = processor

      res.timer = window.setTimeout(() => {
        release(res)
        setStatus("limit")
      }, MAX_VOICE_SECONDS * 1000)

      setStatus("active")
      session.sendRealtimeInput({
        text: `ተጠቃሚው የድምፅ ረዳቱን አሁን ከፈተ\u1362 የመጀመሪያ ንግግርህ ይህ ዓረፍተ ነገር ብቻ ይሁን\u1363 ቃል በቃል\u1363 ምንም ሳትጨምር ወይም ሳትቀይር\u1365 "${GREETING_AM}"`,
      })
    } catch {
      release(res)
      setStatus("error")
    }
  }

  function stopSession() {
    release(resRef.current)
    setStatus("idle")
  }

  function toggleMic() {
    const res = resRef.current
    res.micEnabled = !res.micEnabled
    setMicEnabled(res.micEnabled)
  }

  function onTapDoctor(d: DoctorCard) {
    chooseDoctor(d.id)
    sendText(`The patient tapped the doctor ${d.name} on the screen. Say the doctor's name once and ask which day suits them.`)
  }

  async function onTapDay(date: string) {
    const out = await showTimes(date)
    if (typeof out.error === "string") {
      sendText(`The patient tapped the day ${date}, but there was a problem: ${out.error} Tell them kindly and offer another day.`)
      return
    }
    if (out.count === 0) {
      sendText(`The patient tapped the day ${date}. There are no free times that day. Tell them and ask for another day.`)
      return
    }
    sendText(
      `The patient tapped the day ${date}. The free times are shown on the screen. Say two or three of them using ethiopian_time exactly as written, or standard_time if the conversation is in English, then ask which they prefer. free_times: ${JSON.stringify(out.free_times)}`
    )
  }

  async function onTapTime(at: string) {
    const out = await finalize(at)
    if (typeof out.error === "string") {
      sendText(`The patient tapped that time but it could not be booked: ${out.error} Offer other times.`)
      return
    }
    sendText(`The patient tapped the time ${ethiopianTime(at)} (${standardTime12(at)}). ${finalInstruction()}`)
  }

  const live = status === "active"
  const chips = doctor ? dayChips(lang) : []

  const statusText: Record<Status, string> = {
    idle: t("Tap the microphone and talk. Headphones are recommended.", "ማይክሮፎኑን ነክተው ይናገሩ\u1362 የጆሮ ማዳመጫ ቢጠቀሙ ይመረጣል\u1362"),
    connecting: t("Connecting...", "በመገናኘት ላይ..."),
    active: t("Listening... speak now.", "እያዳመጥኩ ነው\u1362 ይናገሩ\u1362"),
    error: t("Something went wrong. Please try again.", "ችግር ተፈጥሯል\u1362 እባክዎ እንደገና ይሞክሩ\u1362"),
    denied: t(
      "Microphone access is blocked. Allow it in your browser settings, then try again.",
      "የማይክሮፎን መዳረሻ ተዘግቷል\u1362 በአሳሽዎ ቅንብር ውስጥ ፈቅደው እንደገና ይሞክሩ\u1362"
    ),
    limit: t(
      "Session time is over. Tap the microphone to start again.",
      "የክፍለ ጊዜው ተጠናቋል\u1362 እንደገና ለመጀመር ማይክሮፎኑን ይንኩ\u1362"
    ),
    emergency: "",
  }

  if (status === "emergency") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 overflow-y-auto p-6 text-center">
        <p role="alert" className="whitespace-pre-wrap rounded-2xl bg-danger-soft px-4 py-4 text-sm text-danger">
          {EMERGENCY_REPLY}
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="btn-animated rounded-full bg-tile px-6 py-2.5 text-sm font-medium text-ink hover:bg-border"
        >
          {t("Close", "ዝጋ")}
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={live ? stopSession : startSession}
            disabled={status === "connecting" || redirecting}
            aria-label={live ? t("End voice session", "ድምፅ ረዳቱን ጨርስ") : t("Start voice session", "ድምፅ ረዳቱን ጀምር")}
            className={`btn-animated flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white disabled:opacity-60 ${
              live ? "animate-pulse bg-danger hover:bg-danger-dark" : "bg-primary hover:bg-primary-dark"
            }`}
          >
            {live ? <PhoneOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
          </button>
          <p className="min-w-0 text-sm text-ink/70">{live && caption ? caption : statusText[status]}</p>
        </div>

        {problem && (
          <div className="rounded-2xl bg-tile px-4 py-3">
            <p className="text-xs font-medium text-ink/60">{t("Your problem", "ችግርዎ")}</p>
            <p className="text-sm">{problem}</p>
          </div>
        )}

        {doctors.length > 0 && !redirecting && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-ink/60">{t("Choose a doctor", "ሐኪም ይምረጡ")}</p>
            {doctors.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onTapDoctor(d)}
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

        {doctor && !redirecting && (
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

            <div>
              <p className="mb-2 text-xs font-medium text-ink/60">{t("Choose a day", "ቀን ይምረጡ")}</p>
              <div className="flex flex-wrap gap-2">
                {chips.map((c) => (
                  <button
                    key={c.date}
                    type="button"
                    onClick={() => onTapDay(c.date)}
                    aria-pressed={slots?.date === c.date}
                    className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                      slots?.date === c.date
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-surface hover:border-primary"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {slots && slots.options.length === 0 && (
              <p className="text-sm text-ink/60">
                {t("No free times on this day. Choose another day.", "በዚህ ቀን ነጻ ሰዓት የለም\u1362 ሌላ ቀን ይምረጡ\u1362")}
              </p>
            )}

            {slots && slots.options.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-ink/60">{t("Choose a time", "ሰዓት ይምረጡ")}</p>
                <div className="grid grid-cols-3 gap-2">
                  {slots.options.slice(0, 24).map((o) => {
                    const label = timeLabels(o.at, lang)
                    return (
                      <button
                        key={o.at}
                        type="button"
                        onClick={() => onTapTime(o.at)}
                        className="rounded-xl border border-border bg-surface px-1 py-2 text-center transition-colors hover:border-primary hover:text-primary"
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

        {redirecting && (
          <div className="flex items-center gap-3 rounded-2xl bg-tile px-4 py-4 text-sm">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            {t("Taking you to confirmation...", "ወደ ማረጋገጫ እየወሰድኩዎት ነው...")}
          </div>
        )}
      </div>

      <p className="px-4 pb-2 text-xs text-ink/50">
        {t(
          "This assistant does not give a diagnosis. In an emergency, go to the nearest hospital.",
          "ይህ ረዳት ምርመራ አይሰጥም\u1362 አስቸኳይ ሁኔታ ከሆነ ወደ ቅርብ ሆስፒታል ይሂዱ\u1362"
        )}
      </p>

      {live && !redirecting && (
        <div className="flex gap-2 border-t border-border p-3">
          <button
            type="button"
            onClick={toggleMic}
            className={`btn-animated flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium ${
              micEnabled ? "bg-tile text-ink" : "bg-accent text-white"
            }`}
          >
            {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            {micEnabled ? t("Mute mic", "ማይክሮፎን አጥፋ") : t("Unmute mic", "ማይክሮፎን አብራ")}
          </button>
          <button
            type="button"
            onClick={stopSession}
            className="btn-animated flex flex-1 items-center justify-center gap-2 rounded-full bg-danger px-4 py-2.5 text-sm font-medium text-white hover:bg-danger-dark"
          >
            <PhoneOff className="h-4 w-4" />
            {t("End", "ጨርስ")}
          </button>
        </div>
      )}
    </div>
  )
}