import { GoogleGenAI, Type, type Content, type FunctionDeclaration, type Part } from "@google/genai"
import type { SupabaseClient } from "@supabase/supabase-js"
import { getAuthContext } from "@/lib/serverAuth"
import { getSlots, listDoctors, prepareBooking } from "@/lib/bookingTools"
import type { BookingDraft, DoctorCard, SlotsResult } from "@/lib/bookingTypes"
import { EMERGENCY_REPLY, looksLikeEmergency } from "@/lib/emergency"
import { formatSlot, nowDescription } from "@/lib/ethioDate"

const MODEL = "gemini-3.6-flash"
const MAX_MESSAGE_CHARS = 600
const MAX_HISTORY_ENTRIES = 30
const MAX_HISTORY_JSON = 150000
const MAX_TOOL_ROUNDS = 5
const FALLBACK_REPLY =
  "ይቅርታ አልተሳካም እባክዎ እንደገና ይሞክሩ\n\nSorry, something went wrong. Please try again."

interface TurnState {
  doctors?: DoctorCard[]
  slots?: SlotsResult
  draft?: BookingDraft
}

const functionDeclarations: FunctionDeclaration[] = [
  {
    name: "list_doctors",
    description: "Lists the real doctors of Ethio Hospital with their specialty. Always use this before suggesting a doctor.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        specialty: {
          type: Type.STRING,
          description: "Optional English specialty name such as Cardiology, Neurology, Pediatrics, General Medicine, Dermatology, Psychiatry. Leave empty to list all doctors.",
        },
      },
    },
  },
  {
    name: "get_available_slots",
    description: "Returns the free appointment times of one doctor on one day.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        doctor_id: { type: Type.STRING, description: "The doctor_id returned by list_doctors." },
        date: { type: Type.STRING, description: "The day in YYYY-MM-DD format, in Addis Ababa time." },
      },
      required: ["doctor_id", "date"],
    },
  },
  {
    name: "prepare_booking",
    description: "Prepares the booking card for the patient once the doctor, the exact free time and the reason are known. It does not book or charge anything.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        doctor_id: { type: Type.STRING, description: "The doctor_id returned by list_doctors." },
        slot_at: { type: Type.STRING, description: "The exact value of the at field returned by get_available_slots." },
        reason: { type: Type.STRING, description: "The patient's problem in one or two short sentences, in the patient's own words." },
      },
      required: ["doctor_id", "slot_at", "reason"],
    },
  },
]

function buildSystemInstruction() {
  return `You are the appointment booking assistant of Ethio Hospital in Addis Ababa, Ethiopia. Your only job is to help the patient book a video appointment with a doctor. Many patients are not comfortable with apps, so be patient, warm and simple.

LANGUAGE: Always write in Amharic (Ge'ez script) using simple, polite everyday words. Only if the patient's very first message is in English, use English for the whole conversation. When you write Amharic, never mix in English words or Latin letters: always use the Amharic word (for example ሐኪም, ቀጠሮ, ሆስፒታል) and write names in Ge'ez script.

Current date and time: ${nowDescription()}.

RULES:
- Never diagnose, never explain illnesses, and never give medical or medication advice. If asked, politely say that the doctor will help during the consultation.
- Ask the patient in one short question what the problem is, so the doctor can read it before accepting. Do not ask more medical questions than that.
- Use the problem only to choose which specialty's doctors to list. If you are unsure, list General Medicine doctors first. Call list_doctors to see the real doctors. Never invent doctors, specialties or times.
- After the patient picks a doctor, ask which day suits them. Work out words like today, tomorrow or a weekday from the current date above. Then call get_available_slots and offer a few of the free times. If there are none, offer another day.
- Always state times on the standard 24-hour clock, for example 14:30. Many Ethiopians use the Ethiopian clock, where 6 hours are added or removed, so when a patient says a time such as 3 o'clock, confirm the exact standard time with them before choosing.
- When the doctor, the exact free time and the reason are known, call prepare_booking. Then tell the patient briefly to check the card shown below and press the button to continue and confirm. Never say that the appointment is booked.
- Keep every message to one to three short sentences. Do not use lists or markdown.
- If the patient asks about anything other than booking an appointment, politely say you can only help with booking.
- If the patient describes a possible emergency, tell them to go to the nearest hospital emergency department immediately instead of booking.`
}

function trimHistory(contents: Content[]): Content[] {
  let start = Math.max(0, contents.length - MAX_HISTORY_ENTRIES)
  while (start < contents.length) {
    const entry = contents[start]
    const parts = entry.parts ?? []
    const plainUser =
      entry.role === "user" &&
      parts.some((p) => typeof p.text === "string") &&
      !parts.some((p) => p.functionResponse)
    if (plainUser) break
    start++
  }
  return contents.slice(start)
}

function sanitizeHistory(raw: unknown): Content[] {
  if (!Array.isArray(raw)) return []
  if (JSON.stringify(raw).length > MAX_HISTORY_JSON) return []
  const out: Content[] = []
  for (const item of raw) {
    if (!item || typeof item !== "object") return []
    const role = (item as { role?: unknown }).role
    const parts = (item as { parts?: unknown }).parts
    if ((role !== "user" && role !== "model") || !Array.isArray(parts)) return []
    out.push({ role, parts: parts as Part[] })
  }
  return trimHistory(out)
}

async function runTool(
  name: string,
  args: Record<string, unknown>,
  supabase: SupabaseClient,
  state: TurnState
): Promise<Record<string, unknown>> {
  if (name === "list_doctors") {
    const specialty = typeof args.specialty === "string" ? args.specialty : undefined
    const { doctors, matchedSpecialty } = await listDoctors(supabase, specialty)
    state.doctors = doctors
    state.slots = undefined
    return {
      matched_specialty: matchedSpecialty,
      doctors: doctors.map((d) => ({ doctor_id: d.id, name: d.name, specialty: d.specialty, bio: d.bio })),
    }
  }

  if (name === "get_available_slots") {
    const doctorId = typeof args.doctor_id === "string" ? args.doctor_id : ""
    const date = typeof args.date === "string" ? args.date : ""
    const out = await getSlots(supabase, doctorId, date)
    if (out.error || !out.result) return { error: out.error ?? "Could not read the schedule." }
    state.slots = out.result
    state.doctors = undefined
    return {
      date,
      count: out.result.options.length,
      free_slots: out.result.options.map((o) => ({ at: o.at, label: formatSlot(o.at, "en") })),
    }
  }

  if (name === "prepare_booking") {
    const doctorId = typeof args.doctor_id === "string" ? args.doctor_id : ""
    const slotAt = typeof args.slot_at === "string" ? args.slot_at : ""
    const reason = typeof args.reason === "string" ? args.reason : ""
    const out = await prepareBooking(supabase, doctorId, slotAt, reason)
    if (out.error || !out.draft) return { error: out.error ?? "Could not prepare the booking." }
    state.draft = out.draft
    state.doctors = undefined
    state.slots = undefined
    return { ok: true, message: "The booking card is now shown to the patient. Tell them to check it and press the button to continue and confirm." }
  }

  return { error: "Unknown tool." }
}

export async function POST(req: Request) {
  const context = await getAuthContext(req)
  if (!context) {
    return Response.json({ error: "እባክዎ መጀመሪያ ይግቡ / Please log in first." }, { status: 401 })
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

  const history = sanitizeHistory(body?.history)

  if (looksLikeEmergency(message)) {
    const contents: Content[] = [
      ...history,
      { role: "user", parts: [{ text: message }] },
      { role: "model", parts: [{ text: EMERGENCY_REPLY }] },
    ]
    return Response.json({ reply: EMERGENCY_REPLY, history: trimHistory(contents), emergency: true })
  }

  const state: TurnState = {}
  const contents: Content[] = [...history, { role: "user", parts: [{ text: message }] }]

  try {
    const ai = new GoogleGenAI({ apiKey })

    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const response = await ai.models.generateContent({
        model: MODEL,
        contents,
        config: {
          systemInstruction: buildSystemInstruction(),
          tools: [{ functionDeclarations }],
          maxOutputTokens: 1500,
        },
      })

      const modelContent = response.candidates?.[0]?.content
      const calls = response.functionCalls ?? []

      if (calls.length === 0) {
        const reply = (response.text ?? "").trim() || FALLBACK_REPLY
        contents.push(modelContent ?? { role: "model", parts: [{ text: reply }] })
        return Response.json({
          reply,
          history: trimHistory(contents),
          doctors: state.draft ? undefined : state.doctors,
          slots: state.draft ? undefined : state.slots,
          draft: state.draft,
        })
      }

      if (modelContent) contents.push(modelContent)

      const parts: Part[] = []
      for (const call of calls) {
        let result: Record<string, unknown>
        try {
          result = await runTool(call.name ?? "", call.args ?? {}, context.supabase, state)
        } catch {
          result = { error: "The tool failed. Try again or tell the patient." }
        }
        parts.push({ functionResponse: { name: call.name ?? "", response: result, id: call.id } })
      }
      contents.push({ role: "user", parts })
    }

    return Response.json({
      reply: FALLBACK_REPLY,
      history: trimHistory(contents),
      doctors: state.draft ? undefined : state.doctors,
      slots: state.draft ? undefined : state.slots,
      draft: state.draft,
    })
  } catch (err) {
    console.error("AI route failed:", err)
    return Response.json(
      { error: "ረዳቱ አሁን ተጠምዷል እባክዎ ትንሽ ቆይተው ይሞክሩ / The assistant is busy. Please try again in a moment." },
      { status: 502 }
    )
  }
}