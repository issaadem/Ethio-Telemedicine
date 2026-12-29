"use client"
import { useLang } from "@/lib/useLang"
import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { Specialty } from "@/components/T"
import { AppointmentTimestamps, StatusBadge } from "@/components/AppointmentUI"
import LoadingSpinner from "@/components/LoadingSpinner"
import { doctorLabel } from "@/lib/doctorName"

interface Appointment {
  id: string
  scheduled_at: string
  created_at: string
  status: string
  doctors: { profiles: { full_name: string } | null; specialties: { name: string } | null } | null
}

interface Prescription {
  id: string
  medication: string
  dosage: string
  instructions: string | null
  created_at: string
}

export default function PatientRecordsPage() {
  const { lang, t } = useLang()
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    async function loadRecords() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError("You must be logged in to view your records.")
        setLoading(false)
        return
      }
      const { data: apptData, error: apptError } = await supabase
        .from("appointments")
        .select(`id, scheduled_at, created_at, status, doctors ( profiles ( full_name ), specialties ( name ) )`)
        .eq("patient_id", user.id)
        .order("scheduled_at", { ascending: false })
      const { data: presData, error: presError } = await supabase
        .from("prescriptions")
        .select("id, medication, dosage, instructions, created_at")
        .eq("patient_id", user.id)
        .order("created_at", { ascending: false })
      if (apptError || presError) {
        setError(apptError?.message || presError?.message || "Something went wrong.")
      } else {
        setAppointments((apptData as unknown as Appointment[]) || [])
        setPrescriptions((presData as Prescription[]) || [])
      }
      setLoading(false)
    }
    loadRecords()
  }, [])

  if (loading) return <LoadingSpinner label={t("Loading your records...", "መዝገብዎ እየተጫነ ነው...")} />
  if (error) return <p className="max-w-3xl mx-auto px-4 sm:px-6 py-6 md:py-16 text-danger">{error}</p>

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 md:py-16 space-y-8 md:space-y-14">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold mb-5 md:mb-8">{t("Your Appointment History", "የቀጠሮ ታሪክዎ")}</h1>
        <div className="space-y-3">
          {appointments.map((appt) => (
            <div key={appt.id} className="card border-l-4 border-l-primary p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{doctorLabel(appt.doctors?.profiles?.full_name, lang)}</p>
                  <p className="text-sm text-primary"><Specialty name={appt.doctors?.specialties?.name} /></p>
                </div>
                <StatusBadge status={appt.status} />
              </div>
              <AppointmentTimestamps scheduledAt={appt.scheduled_at} createdAt={appt.created_at} />
            </div>
          ))}
          {appointments.length === 0 && <p className="text-ink/60">{t("No appointments yet.", "እስካሁን ቀጠሮ የለም")}</p>}
        </div>
      </div>

      <div>
        <h2 className="text-2xl font-bold mb-8">{t("Your Prescriptions", "የመድኃኒት ማዘዣዎችዎ")}</h2>
        <div className="space-y-3">
          {prescriptions.map((p) => (
            <div key={p.id} className="card border-l-4 border-l-accent p-5">
              <p className="font-semibold">{p.medication} &middot; {p.dosage}</p>
              {p.instructions && <p className="text-sm text-ink/70 mt-1">{p.instructions}</p>}
              <p className="text-sm text-ink/50 mt-1">{new Date(p.created_at).toLocaleDateString(t("en-US", "am-ET"))}</p>
            </div>
          ))}
          {prescriptions.length === 0 && <p className="text-ink/60">{t("No prescriptions yet.", "እስካሁን የመድኃኒት ማዘዣ የለም")}</p>}
        </div>
      </div>
    </div>
  )
}
