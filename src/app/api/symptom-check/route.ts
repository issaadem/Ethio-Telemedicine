import { GoogleGenAI } from "@google/genai"
import { getUserFromRequest } from "@/lib/serverAuth"

const MAX_MESSAGE_CHARS = 600
const MAX_HISTORY_MESSAGES = 12
const MAX_HISTORY_CHARS = 1200

interface ClientMessage {
  role: "user" | "model"
  parts: { text: string }[]
}

function cleanHistory(raw: unknown): ClientMessage[] {
  if (!Array.isArray(raw)) return []
  const cleaned: ClientMessage[] = []
  for (const item of raw.slice(-MAX_HISTORY_MESSAGES)) {
    const role = item?.role
    const text = item?.parts?.[0]?.text
    if ((role === "user" || role === "model") && typeof text === "string" && text.trim()) {
      cleaned.push({ role, parts: [{ text: text.slice(0, MAX_HISTORY_CHARS) }] })
    }
  }
  while (cleaned.length > 0 && cleaned[0].role !== "user") cleaned.shift()
  return cleaned
}

export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) {
    return Response.json({ error: "Please log in to use the assistant." }, { status: 401 })
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return Response.json({ error: "The assistant is not configured." }, { status: 500 })
  }

  const body = await req.json().catch(() => null)
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, MAX_MESSAGE_CHARS) : ""
  if (!message) {
    return Response.json({ error: "Message is empty." }, { status: 400 })
  }

  const systemInstruction = `You are a medical intake triage assistant for Ethio Hospital in Addis Ababa, Ethiopia.
Respond in the same language the patient uses (Amharic or English).
Ask clear follow-up questions to understand their symptoms, one or two at a time.
Once you have enough information, recommend either: (1) which hospital specialty they should book with, or (2) that they should seek urgent in-person/emergency care if symptoms sound serious.
Never provide a diagnosis or medication advice. Be warm, clear, and concise.`

  const contents = [
    ...cleanHistory(body?.history),
    { role: "user", parts: [{ text: message }] },
  ]

  try {
    const ai = new GoogleGenAI({ apiKey })
    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents,
      config: { systemInstruction, maxOutputTokens: 800 },
    })
    return Response.json({ reply: response.text })
  } catch (err) {
    console.error("AI route failed:", err)
    return Response.json({ error: "The assistant is busy right now. Please try again in a moment." }, { status: 502 })
  }
}