"use client"
import VoicePanel from "@/components/assistant/VoicePanel"

export default function VoiceCheckPage() {
  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-6 md:py-12">
      <h1 className="text-2xl font-bold mb-4 text-center">Voice Symptom Checker</h1>
      <div className="card h-[26rem] overflow-hidden">
        <VoicePanel />
      </div>
    </div>
  )
}