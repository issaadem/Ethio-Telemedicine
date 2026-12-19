"use client"
import { useEffect, useRef, useState } from "react"
import { GoogleGenAI, Modality } from "@google/genai"
import { Mic, MicOff, PhoneOff } from "lucide-react"
import { authFetch } from "@/lib/authFetch"
import { downsampleTo16k } from "@/lib/liveAudio"

const MAX_VOICE_SECONDS = 300

interface LiveSession {
  close: () => void
  sendRealtimeInput: (input: { audio: { data: string; mimeType: string } }) => void
}

interface LiveServerMessage {
  serverContent?: {
    modelTurn?: {
      parts?: { inlineData?: { data?: string } }[]
    }
  }
}

type Status = "idle" | "connecting" | "active" | "error" | "denied" | "limit"

interface Resources {
  session: LiveSession | null
  stream: MediaStream | null
  audioContext: AudioContext | null
  processor: ScriptProcessorNode | null
  source: MediaStreamAudioSourceNode | null
  timer: number | null
  nextPlayTime: number
  micEnabled: boolean
}

const statusText: Record<Status, string> = {
  idle: "Tap the microphone and speak in Amharic or English. Headphones are recommended.",
  connecting: "Connecting...",
  active: "Listening... speak now.",
  error: "Something went wrong. Please try again.",
  denied: "Microphone access is blocked. Allow it in your browser settings, then try again.",
  limit: "Session limit reached. Tap the microphone to start a new one.",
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
    res.stream.getTracks().forEach((t) => t.stop())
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

function floatTo16BitPCM(input: Float32Array) {
  const buffer = new ArrayBuffer(input.length * 2)
  const view = new DataView(buffer)
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]))
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return buffer
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  let binary = ""
  const bytes = new Uint8Array(buffer)
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

function playAudioChunk(base64Data: string, ctx: AudioContext, res: Resources) {
  const binary = atob(base64Data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  const int16 = new Int16Array(bytes.buffer)
  const float32 = new Float32Array(int16.length)
  for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768
  const audioBuffer = ctx.createBuffer(1, float32.length, 24000)
  audioBuffer.copyToChannel(float32, 0)
  const source = ctx.createBufferSource()
  source.buffer = audioBuffer
  source.connect(ctx.destination)
  const startTime = Math.max(ctx.currentTime, res.nextPlayTime)
  source.start(startTime)
  res.nextPlayTime = startTime + audioBuffer.duration
}

export default function VoicePanel() {
  const [status, setStatus] = useState<Status>("idle")
  const [micEnabled, setMicEnabled] = useState(true)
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

  useEffect(() => {
    const res = resRef.current
    return () => release(res)
  }, [])

  function toggleMic() {
    const res = resRef.current
    res.micEnabled = !res.micEnabled
    setMicEnabled(res.micEnabled)
  }

  async function startSession() {
    const res = resRef.current
    release(res)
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

      const tokenRes = await authFetch("/api/voice-token", { method: "POST" })
      if (!tokenRes.ok) throw new Error("token")
      const { token } = await tokenRes.json()

      const client = new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: "v1alpha" } })

      const session = await client.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction:
            "You are a friendly medical intake assistant for Ethio Hospital in Addis Ababa. Speak in the same language the patient uses (Amharic or English). Ask about their symptoms with short spoken questions, then recommend a specialty to book with, or urgent care if it sounds serious. Never diagnose or prescribe.",
        },
        callbacks: {
          onmessage: (msg: LiveServerMessage) => {
            const audioData = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data
            if (audioData && res.audioContext) playAudioChunk(audioData, res.audioContext, res)
          },
          onerror: () => setStatus("error"),
          onclose: () => setStatus((s) => (s === "active" || s === "connecting" ? "idle" : s)),
        },
      })
      res.session = session as unknown as LiveSession

      const source = audioContext.createMediaStreamSource(stream)
      const processor = audioContext.createScriptProcessor(4096, 1, 1)
      processor.onaudioprocess = (e) => {
        const assistantIsTalking = audioContext.currentTime < res.nextPlayTime
        if (!res.micEnabled || assistantIsTalking) return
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
    } catch {
      release(res)
      setStatus("error")
    }
  }

  function stopSession() {
    release(resRef.current)
    setStatus("idle")
  }

  const live = status === "active"

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 overflow-y-auto p-6 text-center">
      <button
        type="button"
        onClick={live ? stopSession : startSession}
        disabled={status === "connecting"}
        aria-label={live ? "End voice session" : "Start voice session"}
        className={`btn-animated flex h-24 w-24 items-center justify-center rounded-full text-white disabled:opacity-60 ${
          live ? "animate-pulse bg-danger hover:bg-danger-dark" : "bg-primary hover:bg-primary-dark"
        }`}
      >
        {live ? <PhoneOff className="h-9 w-9" /> : <Mic className="h-9 w-9" />}
      </button>
      <p className="max-w-xs text-sm text-ink/70">{statusText[status]}</p>
      {live && (
        <button
          type="button"
          onClick={toggleMic}
          className={`btn-animated flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium ${
            micEnabled ? "bg-tile text-ink" : "bg-accent text-white"
          }`}
        >
          {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          {micEnabled ? "Mute mic" : "Unmute mic"}
        </button>
      )}
      <p className="max-w-xs text-xs text-ink/50">
        Sessions last up to {MAX_VOICE_SECONDS / 60} minutes. The assistant does not give a diagnosis.
      </p>
    </div>
  )
}