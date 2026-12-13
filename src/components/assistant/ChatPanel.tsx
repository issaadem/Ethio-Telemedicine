"use client"
import { useEffect, useRef, useState } from "react"
import { Send } from "lucide-react"
import { authFetch } from "@/lib/authFetch"

interface Message {
  role: "user" | "model"
  parts: { text: string }[]
}

export default function ChatPanel() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages, loading])

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault()
    const text = input.trim()
    if (!text || loading) return

    const history = messages
    const next: Message[] = [...messages, { role: "user", parts: [{ text }] }]
    setMessages(next)
    setInput("")
    setLoading(true)

    let reply = "Sorry, something went wrong. Please try again."
    try {
      const res = await authFetch("/api/symptom-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.reply) {
        reply = data.reply
      } else if (res.status === 401) {
        reply = "Please log in to use the assistant."
      } else if (data?.error) {
        reply = data.error
      }
    } catch {
      reply = "Sorry, I could not connect. Please check your internet and try again."
    }

    setMessages([...next, { role: "model", parts: [{ text: reply }] }])
    setLoading(false)
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-sm text-ink/60">
            Hello! Tell me how you are feeling, in Amharic or English, and I will help you find the right specialist.
          </p>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${
              msg.role === "user" ? "ml-auto bg-primary text-white" : "bg-tile text-ink"
            }`}
          >
            {msg.parts[0].text}
          </div>
        ))}
        {loading && <div className="max-w-[85%] rounded-2xl bg-tile px-4 py-2.5 text-sm text-ink/60">Typing...</div>}
        <div ref={endRef} />
      </div>
      <p className="px-4 pb-2 text-xs text-ink/50">
        This assistant does not give a diagnosis. In an emergency, go to the nearest hospital.
      </p>
      <form onSubmit={sendMessage} className="flex gap-2 border-t border-border p-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your symptoms..."
          maxLength={600}
          className="min-w-0 flex-1 rounded-full border border-border bg-surface px-4 py-3 text-base text-ink transition-colors focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="btn-animated flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-white hover:bg-primary-dark disabled:opacity-50"
        >
          <Send className="h-5 w-5" />
        </button>
      </form>
    </div>
  )
}