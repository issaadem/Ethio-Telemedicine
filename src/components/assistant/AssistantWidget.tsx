"use client"
import { useState } from "react"
import { usePathname } from "next/navigation"
import { Bot, MessageCircle, Mic, X } from "lucide-react"
import { useAuth } from "@/components/AuthProvider"
import BookingChat from "@/components/assistant/BookingChat"
import VoicePanel from "@/components/assistant/VoicePanel"

const HIDDEN_PREFIXES = ["/call/", "/symptom-check", "/voice-check"]

export default function AssistantWidget() {
  const { role } = useAuth()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<"chat" | "voice">("chat")

  if (role !== "patient") return null

  const hidden = HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))
  const voiceActive = open && !hidden && tab === "voice"

  const tabClass = (value: "chat" | "voice") =>
    `flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
      tab === value ? "bg-primary text-white" : "text-ink/70 hover:text-ink"
    }`

  return (
    <div className={hidden ? "hidden" : ""}>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open assistant"
          className="btn-animated fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg hover:bg-primary-dark"
        >
          <Bot className="h-6 w-6" />
        </button>
      )}

      <section
        aria-label="Ethio assistant"
        aria-hidden={!open}
        className={`${open ? "flex" : "hidden"} fixed inset-x-0 bottom-0 z-40 h-[85dvh] flex-col overflow-hidden rounded-t-3xl border border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-2xl md:inset-x-auto md:bottom-6 md:right-6 md:h-[560px] md:w-[380px] md:rounded-3xl md:pb-0`}
      >
        <header className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
          <div className="flex items-center gap-1 rounded-full bg-tile p-1">
            <button type="button" onClick={() => setTab("chat")} className={tabClass("chat")}>
              <MessageCircle className="h-4 w-4" />
              Chat
            </button>
            <button type="button" onClick={() => setTab("voice")} className={tabClass("voice")}>
              <Mic className="h-4 w-4" />
              Voice
            </button>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close assistant"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-ink/60 transition-colors hover:bg-tile hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="min-h-0 flex-1">
          <div className={tab === "chat" ? "h-full" : "hidden"}>
            <BookingChat onDone={() => setOpen(false)} />
          </div>
          {voiceActive && <VoicePanel />}
        </div>
      </section>
    </div>
  )
}