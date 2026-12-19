"use client"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { CalendarCheck, Send, Stethoscope } from "lucide-react"
import { authFetch } from "@/lib/authFetch"
import { formatDay, formatSlot, formatTime, type Lang } from "@/lib/ethioDate"
import { saveDraft } from "@/lib/bookingDraft"
import { specialtyLabel } from "@/lib/specialties"
import { doctorLabel } from "@/lib/doctorName"
import type { BookingDraft, DoctorCard, SlotsResult } from "@/lib/bookingTypes"

interface ChatMessage {
  id: number
  role: "user" | "assistant"
  text: string
  doctors?: DoctorCard[]
  slots?: SlotsResult
  draft?: BookingDraft
}

const TEXT = {
  am: {
    greeting: "ሰላም! እኔ የኢትዮ ሆስፒታል የቀጠሮ ረዳት ነኝ። ከዶክተር ጋር ቀጠሮ ለመያዝ ልረዳዎት እችላለሁ።",
    start: "ቀጠሮ ይያዙ",
    startMessage: "ቀጠሮ መያዝ እፈልጋለሁ",
    placeholder: "እዚህ ይጻፉ...",
    typing: "እየጻፈ ነው...",
    sendLabel: "ላክ",
    choose: (name: string, specialty: string) => `ምርጫዬ፦ ${name} (${specialty})`,
    time: (label: string) => `ሰዓት፦ ${label}`,
    cardTitle: "የቀጠሮዎ ማጠቃለያ",
    doctor: "ዶክተር",
    specialty: "ስፔሻሊቲ",
    when: "ቀን እና ሰዓት",
    fee: "ክፍያ",
    birr: "ብር",
    reason: "ችግርዎ",
    reasonNote: "ይህ ጽሑፍ ዶክተሩ ቀጠሮውን ከመቀበሉ በፊት እንዲያየው ይላካል።",
    pay: "ቀጠሮውን ለማረጋገጥ ይቀጥሉ",
    disclaimer: "ይህ ረዳት ምርመራ አይሰጥም። አስቸኳይ ሁኔታ ከሆነ ወደ ቅርብ ሆስፒታል ይሂዱ።",
    error: "ይቅርታ፣ ችግር ተፈጥሯል። እባክዎ እንደገና ይሞክሩ።",
    login: "እባክዎ መጀመሪያ ይግቡ።",
  },
  en: {
    greeting: "Hello! I am the appointment assistant of Ethio Hospital. I can help you book an appointment with a doctor.",
    start: "Book an appointment",
    startMessage: "I want to book an appointment",
    placeholder: "Type here...",
    typing: "Typing...",
    sendLabel: "Send",
    choose: (name: string, specialty: string) => `I choose: ${name} (${specialty})`,
    time: (label: string) => `Time: ${label}`,
    cardTitle: "Your appointment summary",
    doctor: "Doctor",
    specialty: "Specialty",
    when: "Date and time",
    fee: "Fee",
    birr: "ETB",
    reason: "Your problem",
    reasonNote: "This text is sent so the doctor can read it before accepting the appointment.",
    pay: "Continue to confirm",
    disclaimer: "This assistant does not give a diagnosis. In an emergency, go to the nearest hospital.",
    error: "Sorry, something went wrong. Please try again.",
    login: "Please log in first.",
  },
} as const

function BookingCard({
  draft,
  lang,
  onConfirm,
}: {
  draft: BookingDraft
  lang: Lang
  onConfirm: (reason: string) => void
}) {
  const t = TEXT[lang]
  const [reason, setReason] = useState(draft.reason)
  const fieldId = `reason-${draft.slotAt}`

  return (
    <div className="w-full rounded-2xl border border-border bg-surface p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <CalendarCheck className="h-4 w-4 text-primary" />
        {t.cardTitle}
      </p>
      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-ink/60">{t.doctor}</dt>
          <dd className="text-right font-medium">{doctorLabel(draft.doctorName, lang)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink/60">{t.specialty}</dt>
          <dd className="text-right font-medium">{specialtyLabel(draft.specialty, lang)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink/60">{t.when}</dt>
          <dd className="text-right font-medium">{formatSlot(draft.slotAt, lang)}</dd>
        </div>
      </dl>
      <label htmlFor={fieldId} className="mt-3 block text-xs font-medium text-ink/70">
        {t.reason}
      </label>
      <textarea
        id={fieldId}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        rows={3}
        className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-base text-ink focus:border-primary focus:outline-none"
      />
      <p className="mt-1 text-xs text-ink/50">{t.reasonNote}</p>
      <button
        type="button"
        onClick={() => onConfirm(reason)}
        className="btn-animated mt-3 w-full rounded-full bg-primary py-3 text-sm font-medium text-white hover:bg-primary-dark"
      >
        {t.pay}
      </button>
    </div>
  )
}

export default function BookingChat({ onDone }: { onDone?: () => void }) {
  const router = useRouter()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [history, setHistory] = useState<unknown[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const idRef = useRef(0)
  const endRef = useRef<HTMLDivElement>(null)

  const firstUser = messages.find((m) => m.role === "user")
  const lang: Lang =
    firstUser && !/[\u1200-\u137F]/.test(firstUser.text) && /[A-Za-z]/.test(firstUser.text) ? "en" : "am"
  const t = TEXT[lang]
  const lastId = messages.length > 0 ? messages[messages.length - 1].id : -1

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages, loading])

  async function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed || loading) return

    idRef.current += 1
    const userMessage: ChatMessage = { id: idRef.current, role: "user", text: trimmed }
    setMessages((prev) => [...prev, userMessage])
    setInput("")
    setLoading(true)

    idRef.current += 1
    let assistantMessage: ChatMessage = { id: idRef.current, role: "assistant", text: t.error }

    try {
      const res = await authFetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, history }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.reply) {
        setHistory(Array.isArray(data.history) ? data.history : [])
        assistantMessage = {
          id: assistantMessage.id,
          role: "assistant",
          text: data.reply,
          doctors: data.doctors,
          slots: data.slots,
          draft: data.draft,
        }
      } else if (res.status === 401) {
        assistantMessage.text = t.login
      } else if (typeof data?.error === "string") {
        assistantMessage.text = data.error
      }
    } catch {
      assistantMessage.text = t.error
    }

    setMessages((prev) => [...prev, assistantMessage])
    setLoading(false)
  }

  function confirmDraft(draft: BookingDraft, reason: string) {
    saveDraft({
      doctorId: draft.doctorId,
      doctorName: draft.doctorName,
      specialty: draft.specialty,
      slotAt: draft.slotAt,
      reason: reason.trim(),
    })
    onDone?.()
    router.push("/book")
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <div className="space-y-3">
            <div className="max-w-[85%] rounded-2xl bg-tile px-4 py-2.5 text-sm text-ink">
              {TEXT.am.greeting}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => send(TEXT.am.startMessage)}
                className="btn-animated rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-dark"
              >
                {TEXT.am.start}
              </button>
              <button
                type="button"
                onClick={() => send(TEXT.en.startMessage)}
                className="btn-animated rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-medium hover:border-primary"
              >
                {TEXT.en.start}
              </button>
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const isLast = msg.id === lastId
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-primary px-4 py-2.5 text-sm text-white">
                  {msg.text}
                </div>
              </div>
            )
          }
          return (
            <div key={msg.id} className="flex flex-col items-start gap-2">
              <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-tile px-4 py-2.5 text-sm text-ink">
                {msg.text}
              </div>

              {isLast && msg.doctors && msg.doctors.length > 0 && (
                <div className="w-full space-y-2">
                  {msg.doctors.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => send(t.choose(doctorLabel(d.name, lang), specialtyLabel(d.specialty, lang)))}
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

              {isLast && msg.slots && msg.slots.options.length > 0 && (
                <div className="w-full">
                  <p className="mb-2 text-xs font-medium text-ink/60">
                    {formatDay(msg.slots.options[0].at, lang)}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {msg.slots.options.slice(0, 24).map((o) => (
                      <button
                        key={o.at}
                        type="button"
                        onClick={() => send(t.time(formatSlot(o.at, lang)))}
                        className="rounded-xl border border-border bg-surface py-2 text-sm font-medium transition-colors hover:border-primary hover:text-primary"
                      >
                        {formatTime(o.at, lang)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isLast && msg.draft && (
                <BookingCard draft={msg.draft} lang={lang} onConfirm={(reason) => confirmDraft(msg.draft as BookingDraft, reason)} />
              )}
            </div>
          )
        })}

        {loading && (
          <div className="max-w-[85%] rounded-2xl bg-tile px-4 py-2.5 text-sm text-ink/60">{t.typing}</div>
        )}
        <div ref={endRef} />
      </div>

      <p className="px-4 pb-2 text-xs text-ink/50">{t.disclaimer}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
        className="flex gap-2 border-t border-border p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t.placeholder}
          maxLength={600}
          className="min-w-0 flex-1 rounded-full border border-border bg-surface px-4 py-3 text-base text-ink transition-colors focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label={t.sendLabel}
          className="btn-animated flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-white hover:bg-primary-dark disabled:opacity-50"
        >
          <Send className="h-5 w-5" />
        </button>
      </form>
    </div>
  )
}