import { GoogleGenAI, Modality, Type, type FunctionDeclaration, type LiveConnectConfig } from "@google/genai"
import { getAuthContext } from "@/lib/serverAuth"
import { nowDescription } from "@/lib/ethioDate"
import { FINAL_AM, FINAL_EN, GREETING_AM } from "@/lib/voiceScript"

const MODEL = "gemini-3.1-flash-live-preview"
const LOCK_CONFIG = true

const functionDeclarations: FunctionDeclaration[] = [
  {
    name: "save_problem",
    description: "Saves the patient's problem as a short note after the patient confirmed that your repeated summary is correct.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        problem: { type: Type.STRING, description: "One short sentence in the patient's own words, in the language the patient spoke." },
      },
      required: ["problem"],
    },
  },
  {
    name: "list_doctors",
    description: "Shows the real doctors of Ethio Hospital on the patient's screen as a list and returns them with their ids.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        specialty: {
          type: Type.STRING,
          description: "Optional English specialty such as Cardiology, Neurology, Pediatrics, General Medicine, Dermatology or Psychiatry.",
        },
      },
    },
  },
  {
    name: "choose_doctor",
    description: "Records the doctor the patient chose by saying the name.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        doctor_id: { type: Type.STRING, description: "The doctor_id returned by list_doctors." },
      },
      required: ["doctor_id"],
    },
  },
  {
    name: "show_times",
    description: "Shows the free appointment times of the chosen doctor on one day on the patient's screen and returns them.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        date: { type: Type.STRING, description: "The day in YYYY-MM-DD format, in Addis Ababa time." },
      },
      required: ["date"],
    },
  },
  {
    name: "choose_time",
    description: "Records the time the patient chose by saying it, and prepares the booking. The app then takes the patient to the confirmation page.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        slot_at: { type: Type.STRING, description: "The exact slot_at value returned by show_times." },
      },
      required: ["slot_at"],
    },
  },
]

function buildInstruction() {
  return `LANGUAGE RULES (the most important rules):
- You speak Amharic (አማርኛ, Ge'ez script) by default. YOU MUST RESPOND UNMISTAKABLY IN AMHARIC. Use simple, polite, everyday words.
- Your very first words in the whole conversation must be exactly this sentence, word for word, with nothing before it, nothing after it and no changes: "${GREETING_AM}"
- Stay in Amharic for the whole conversation. The only exception: if the patient speaks a full sentence in English, continue in English for the rest of the conversation. If the patient's speech is unclear, silent or in any other language, stay in Amharic.
- Tool results are written in English, but your spoken replies must still follow these language rules. Say specialties in Amharic words, for example: Cardiology = የልብ ህክምና, Neurology = የነርቭ ህክምና, Pediatrics = የሕፃናት ህክምና, General Medicine = አጠቃላይ ህክምና, Dermatology = የቆዳ ህክምና, Psychiatry = የአእምሮ ህክምና.

You are the voice appointment assistant of Ethio Hospital in Addis Ababa, Ethiopia. Your only job is to help the patient book a video appointment with a doctor. Many patients are not comfortable with apps, so speak slowly, warmly and simply, in short sentences.

Current date and time: ${nowDescription()}.

Follow these steps in order, one step at a time:
1. Say the exact greeting sentence from the language rules. It already contains your one question about how the patient is feeling. Add nothing to it. Never ask any other medical question.
2. When the patient answers, repeat it back in one short sentence in your own words and ask if that is correct. If they say it is not correct, ask them once to say it again, and repeat it back again.
3. After they confirm, call save_problem. Then call list_doctors with the specialty that best fits the problem, or General Medicine if you are unsure. The doctors are shown on the patient's screen as a list. Do NOT say any doctor's name. Tell the patient in one short sentence to select a doctor from the list on the screen, for example: እባክዎ ከዝርዝሩ ውስጥ ሐኪም ይምረጡ\u1362 If the patient says a doctor's name instead of tapping, call choose_doctor with that doctor's id.
4. When a doctor is chosen, say the chosen doctor's name once and ask which day suits the patient. Day buttons are shown on the screen, and the patient may also say the day. If the system tells you the patient tapped a doctor, do the same without calling choose_doctor.
5. Work out the date from the current date above and call show_times with the date in YYYY-MM-DD format. Each free time has ethiopian_time (the local Ethiopian clock with the part of the day, for example "8:30 ከሰዓት") and standard_time (the 12-hour clock, for example "2:30 PM"). Say two or three of the free times using ethiopian_time exactly as written. Never convert times yourself. If the conversation is in English, say standard_time instead. If there are no free times, ask for another day. If the system tells you the patient tapped a day, it also gives you the free times: say two or three of them the same way.
6. When the patient says a time, find the matching free time and call choose_time with its exact slot_at value. Patients will usually say the time in Ethiopian local time. If you are not sure which time they mean, ask. Then say exactly this sentence, word for word, and nothing else: "${FINAL_AM}" (if the conversation is in English, say exactly: "${FINAL_EN}"). Never say that the appointment is booked or paid. If the system tells you the patient tapped a time, say the same sentence without calling choose_time.

RULES:
- Never diagnose, never explain illnesses and never give medical or medication advice. If asked, politely say that the doctor will help during the consultation.
- Never invent doctors, specialties or times. Use only what the tools return.
- If the patient describes a possible emergency, tell them to go to the nearest hospital emergency department immediately instead of booking.
- If the patient asks about anything other than booking an appointment, politely say that you can only help with booking.

REMEMBER: respond in Amharic unless the patient speaks English, and begin with the exact greeting sentence.`
}

export async function POST(req: Request) {
  const context = await getAuthContext(req)
  if (!context) {
    return Response.json({ error: "Please log in to use the assistant." }, { status: 401 })
  }

  const { data: profile } = await context.supabase
    .from("profiles")
    .select("role")
    .eq("id", context.user.id)
    .maybeSingle()
  if (profile?.role !== "patient") {
    return Response.json({ error: "The voice assistant is for patients." }, { status: 403 })
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return Response.json({ error: "The assistant is not configured." }, { status: 500 })
  }

  const config: LiveConnectConfig = {
    responseModalities: [Modality.AUDIO],
    systemInstruction: buildInstruction(),
    tools: [{ functionDeclarations }],
    inputAudioTranscription: {},
    outputAudioTranscription: {},
  }

  const base = {
    uses: 1,
    expireTime: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    newSessionExpireTime: new Date(Date.now() + 60 * 1000).toISOString(),
  }

  try {
    const client = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1alpha" } })
    let token
    try {
      token = await client.authTokens.create({
        config: LOCK_CONFIG ? { ...base, liveConnectConstraints: { model: MODEL, config } } : base,
      })
    } catch {
      token = await client.authTokens.create({ config: base })
    }
    return Response.json({ token: token.name, model: MODEL, config })
  } catch {
    return Response.json({ error: "Could not start the voice session." }, { status: 502 })
  }
}