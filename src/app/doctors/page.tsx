export const dynamic = "force-dynamic"

import { supabase } from "@/lib/supabase"
import T, { Specialty } from "@/components/T"

interface Doctor {
  id: string
  bio: string | null
  profiles: { full_name: string } | null
  specialties: { name: string } | null
}

export default async function DoctorsPage() {
  const { data, error } = await supabase
    .from("doctors")
    .select(`
      id,
      bio,
      specialties ( name ),
      profiles ( full_name )
    `)

  const doctors = data as unknown as Doctor[] | null

  if (error) {
    return <p className="max-w-3xl mx-auto px-4 sm:px-6 py-6 md:py-16 text-red-600">Error loading doctors: {error.message}</p>
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 md:py-16">
      <h1 className="text-2xl md:text-3xl font-bold mb-1"><T en="Our Doctors" am="ሐኪሞቻችን" /></h1>
      <p className="text-ink/60 mb-8"><T en="Board specialists available at Ethio Hospital" am="በኢትዮ ሆስፒታል የሚገኙ ስፔሻሊስቶች" /></p>
      <div className="space-y-3">
        {doctors?.map((doctor) => (
          <div key={doctor.id} className="card border-l-4 border-l-primary p-5">
            <h2 className="text-lg font-semibold">{doctor.profiles?.full_name}</h2>
            <p className="text-sm text-primary"><Specialty name={doctor.specialties?.name} /></p>
            <p className="mt-2 text-sm text-ink/70 line-clamp-2 md:line-clamp-none">{doctor.bio}</p>
          </div>
        ))}
        {doctors?.length === 0 && <p className="text-ink/60"><T en="No doctors found." am="ሐኪም አልተገኘም" /></p>}
      </div>
    </div>
  )
}