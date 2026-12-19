import { getAuthContext } from "@/lib/serverAuth"
import { getAvailableDays, getSlots, listDoctors, prepareBooking } from "@/lib/bookingTools"
import { listDoctorsBySpecialties } from "@/lib/doctorFilter"

function text(value: unknown) {
  return typeof value === "string" ? value : ""
}

export async function POST(req: Request) {
  const context = await getAuthContext(req)
  if (!context) {
    return Response.json({ error: "Please log in first." }, { status: 401 })
  }

  const body = await req.json().catch(() => null)
  const tool = text(body?.tool)
  const args: Record<string, unknown> = body?.args && typeof body.args === "object" ? body.args : {}
  const { supabase } = context

  if (tool === "list_doctors") {
    if (Array.isArray(args.specialties)) {
      const names = args.specialties.filter((n): n is string => typeof n === "string").slice(0, 40)
      const out = await listDoctorsBySpecialties(supabase, names)
      return Response.json(out)
    }
    const specialty = text(args.specialty) || undefined
    const { doctors, matchedSpecialty } = await listDoctors(supabase, specialty)
    return Response.json({ doctors, matchedSpecialty })
  }

  if (tool === "get_available_days") {
    const out = await getAvailableDays(supabase, text(args.doctor_id))
    if (out.error || !out.days) {
      return Response.json({ error: out.error ?? "Could not read the schedule." }, { status: 400 })
    }
    return Response.json({ days: out.days })
  }

  if (tool === "get_slots") {
    const out = await getSlots(supabase, text(args.doctor_id), text(args.date))
    if (out.error || !out.result) {
      return Response.json({ error: out.error ?? "Could not read the schedule." }, { status: 400 })
    }
    return Response.json({ result: out.result })
  }

  if (tool === "prepare_booking") {
    const out = await prepareBooking(supabase, text(args.doctor_id), text(args.slot_at), text(args.reason))
    if (out.error || !out.draft) {
      return Response.json({ error: out.error ?? "Could not prepare the booking." }, { status: 400 })
    }
    return Response.json({ draft: out.draft })
  }

  return Response.json({ error: "Unknown tool." }, { status: 400 })
}