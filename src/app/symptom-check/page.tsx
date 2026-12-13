"use client"
import ChatPanel from "@/components/assistant/ChatPanel"

export default function SymptomCheckPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 md:py-8">
      <h1 className="text-2xl font-bold mb-1">Symptom Checker</h1>
      <p className="text-ink/60 text-sm mb-4">Describe how you are feeling, in Amharic or English.</p>
      <div className="card h-[calc(100dvh-12rem)] md:h-[calc(100dvh-10rem)] overflow-hidden">
        <ChatPanel />
      </div>
    </div>
  )
}