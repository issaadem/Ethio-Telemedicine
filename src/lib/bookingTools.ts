import type { SupabaseClient } from "@supabase/supabase-js"
import { addDaysISO, dateInAddis, isValidDateISO, todayInAddis } from "@/lib/ethioDate"
import {
  CONSULTATION_FEE,
  type BookingDraft,
  type DoctorCard,
  type SlotsResult,
} from "@/lib/bookingTypes"

const MAX_DAYS_AHEAD = 30
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface DoctorRow {
  id: string
  bio: string | null
  profiles: { full_name: string } | null
  specialties: { name: string } | null
}

async function fetchDoctors(supabase: SupabaseClient): Promise<DoctorCard[]> {
  const { data } = await supabase
    .from("doctors")
    .select(`id, bio, profiles ( full_name ), specialties ( name )`)
  const rows = (data as unknown as DoctorRow[] | null) ?? []
  return rows.map((r) => ({
    id: r.id,
    name: r.profiles?.full_name ?? "Doctor",
    specialty: r.specialties?.name ?? "",
    bio: r.bio,
  }))
}

export async function listDoctors(supabase: SupabaseClient, specialty?: string) {
  const all = await fetchDoctors(supabase)
  const q = specialty?.trim().toLowerCase()
  const filtered = q
    ? all.filter((d) => {
        const s = d.specialty.toLowerCase()
        return s !== "" && (s.includes(q) || q.includes(s))
      })
    : all
  const doctors = (filtered.length > 0 ? filtered : all).slice(0, 12)
  return { doctors, matchedSpecialty: filtered.length > 0 }
}

export async function getAvailableDays(
  supabase: SupabaseClient,
  doctorId: string
): Promise<{ error?: string; days?: string[] }> {
  if (!UUID_RE.test(doctorId)) return { error: "Invalid doctor_id." }
  const today = todayInAddis()
  const dates = Array.from({ length: MAX_DAYS_AHEAD + 1 }, (_, i) => addDaysISO(today, i))
  const checks = await Promise.all(
    dates.map(async (day) => {
      const { data, error } = await supabase.rpc("get_available_slots", { p_doctor_id: doctorId, p_day: day })
      if (error) return { day, ok: false, count: 0 }
      const rows = (data as { slot_at: string }[] | null) ?? []
      return { day, ok: true, count: rows.length }
    })
  )
  if (checks.every((c) => !c.ok)) return { error: "Could not read the doctor's schedule." }
  return { days: checks.filter((c) => c.count > 0).map((c) => c.day) }
}

export async function getSlots(
  supabase: SupabaseClient,
  doctorId: string,
  date: string
): Promise<{ error?: string; result?: SlotsResult }> {
  if (!UUID_RE.test(doctorId)) return { error: "Invalid doctor_id. Use an id returned by list_doctors." }
  if (!isValidDateISO(date)) return { error: "date must be in YYYY-MM-DD format." }
  const today = todayInAddis()
  const last = addDaysISO(today, MAX_DAYS_AHEAD)
  if (date < today || date > last) return { error: `date must be between ${today} and ${last}.` }
  const { data, error } = await supabase.rpc("get_available_slots", { p_doctor_id: doctorId, p_day: date })
  if (error) return { error: "Could not read the doctor's schedule." }
  const rows = (data as { slot_at: string }[] | null) ?? []
  return { result: { doctorId, date, options: rows.slice(0, 40).map((r) => ({ at: r.slot_at })) } }
}

export async function prepareBooking(
  supabase: SupabaseClient,
  doctorId: string,
  slotAt: string,
  reason: string
): Promise<{ error?: string; draft?: BookingDraft }> {
  if (!UUID_RE.test(doctorId)) return { error: "Invalid doctor_id." }
  const when = new Date(slotAt)
  if (Number.isNaN(when.getTime())) return { error: "Invalid slot_at. Use a value returned by get_available_slots." }
  const cleanReason = reason.replace(/\s+/g, " ").trim().slice(0, 500)
  if (cleanReason.length < 3) {
    return { error: "Ask the patient what the problem is, then call again with a short reason." }
  }
  const slots = await getSlots(supabase, doctorId, dateInAddis(when))
  if (slots.error || !slots.result) return { error: slots.error ?? "Could not check the schedule." }
  const stillFree = slots.result.options.some((o) => new Date(o.at).getTime() === when.getTime())
  if (!stillFree) return { error: "That time is not available. Offer other free times." }
  const doctors = await fetchDoctors(supabase)
  const doctor = doctors.find((d) => d.id === doctorId)
  if (!doctor) return { error: "Doctor not found." }
  return {
    draft: {
      doctorId,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      slotAt: when.toISOString(),
      reason: cleanReason,
      fee: CONSULTATION_FEE,
    },
  }
}