import type { SupabaseClient } from "@supabase/supabase-js"
import type { DoctorCard } from "@/lib/bookingTypes"

interface DoctorRow {
  id: string
  bio: string | null
  profiles: { full_name: string } | null
  specialties: { name: string } | null
}

export async function listDoctorsBySpecialties(supabase: SupabaseClient, names: string[]) {
  const { data } = await supabase
    .from("doctors")
    .select(`id, bio, profiles ( full_name ), specialties ( name )`)
  const rows = (data as unknown as DoctorRow[] | null) ?? []
  const all: DoctorCard[] = rows.map((r) => ({
    id: r.id,
    name: r.profiles?.full_name ?? "Doctor",
    specialty: r.specialties?.name ?? "",
    bio: r.bio,
  }))
  if (names.length === 0) return { doctors: all.slice(0, 40), matchedSpecialty: true }
  const wanted = new Set(names.map((n) => n.toLowerCase()))
  const filtered = all.filter((d) => wanted.has(d.specialty.toLowerCase()))
  return {
    doctors: (filtered.length > 0 ? filtered : all).slice(0, 40),
    matchedSpecialty: filtered.length > 0,
  }
}