"use client"
import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useRequireRole } from "@/lib/useRequireRole"
import LoadingSpinner from "@/components/LoadingSpinner"
import { Stethoscope, Users, CalendarCheck } from "lucide-react"

interface Appointment {
  id: string
  scheduled_at: string
  status: string
  patient: { full_name: string } | null
  doctor: { full_name: string } | null
}

export default function AdminDashboard() {
  const allowed = useRequireRole(["admin"])
  const [doctorCount, setDoctorCount] = useState(0)
  const [patientCount, setPatientCount] = useState(0)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!allowed) return

    async function loadAdminData() {
      const { count: doctors } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("role", "doctor")

      const { count: patients } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("role", "patient")

      const { data: appts, error: apptError } = await supabase
        .from("appointments")
        .select("id, scheduled_at, status, patient_id, doctor_id")
        .order("scheduled_at", { ascending: false })

      if (apptError) {
        setError(apptError.message)
        setLoading(false)
        return
      }

      const patientIds = [...new Set(appts?.map((a) => a.patient_id))]
      const doctorIds = [...new Set(appts?.map((a) => a.doctor_id))]

      const { data: patientProfiles } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", patientIds)

      const { data: doctorProfiles } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", doctorIds)

      const enriched = (appts || []).map((a) => ({
        id: a.id,
        scheduled_at: a.scheduled_at,
        status: a.status,
        patient: patientProfiles?.find((p) => p.id === a.patient_id) || null,
        doctor: doctorProfiles?.find((p) => p.id === a.doctor_id) || null,
      }))

      setDoctorCount(doctors || 0)
      setPatientCount(patients || 0)
      setAppointments(enriched)
      setLoading(false)
    }
    loadAdminData()
  }, [allowed])

  if (!allowed) return <LoadingSpinner label="Checking access..." />
  if (loading) return <LoadingSpinner label="Loading hospital data..." />
  if (error) return <p className="max-w-4xl mx-auto px-4 sm:px-6 py-6 md:py-16 text-danger">{error}</p>

  const statusStyles: Record<string, string> = {
    pending: "bg-tile text-ink/70",
    confirmed: "bg-primary/10 text-primary",
    completed: "bg-tile text-ink/50",
    cancelled: "bg-danger-soft text-danger",
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 md:py-16">
      <h1 className="text-2xl md:text-3xl font-bold mb-5 md:mb-8">Admin Dashboard</h1>

      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6 sm:mb-10">
        <div className="card p-3 sm:p-6 flex flex-col items-center gap-2 text-center">
          <span className="w-11 h-11 rounded-full bg-tile flex items-center justify-center">
            <Stethoscope className="w-5 h-5 text-primary" />
          </span>
          <p className="text-2xl sm:text-3xl font-bold">{doctorCount}</p>
          <p className="text-sm text-ink/60">Doctors</p>
        </div>
        <div className="card p-3 sm:p-6 flex flex-col items-center gap-2 text-center">
          <span className="w-11 h-11 rounded-full bg-tile flex items-center justify-center">
            <Users className="w-5 h-5 text-primary" />
          </span>
          <p className="text-2xl sm:text-3xl font-bold">{patientCount}</p>
          <p className="text-sm text-ink/60">Patients</p>
        </div>
        <div className="card p-3 sm:p-6 flex flex-col items-center gap-2 text-center">
          <span className="w-11 h-11 rounded-full bg-tile flex items-center justify-center">
            <CalendarCheck className="w-5 h-5 text-primary" />
          </span>
          <p className="text-2xl sm:text-3xl font-bold">{appointments.length}</p>
          <p className="text-sm text-ink/60">Appointments</p>
        </div>
      </div>

      <h2 className="text-xl font-bold mb-4">All Appointments</h2>
      <div className="space-y-3">
        {appointments.map((appt) => (
          <div key={appt.id} className="card border-l-4 border-l-primary p-5">
            <p className="font-semibold">{appt.patient?.full_name} <span className="font-normal text-ink/50">with</span> {appt.doctor?.full_name}</p>
            <p className="text-sm text-ink/60 mb-2">
              {new Date(appt.scheduled_at).toLocaleString()}
            </p>
            <span className={`text-xs font-medium px-3 py-1 rounded-full ${statusStyles[appt.status] || "bg-tile"}`}>
              {appt.status}
            </span>
          </div>
        ))}
        {appointments.length === 0 && <p className="text-ink/60">No appointments yet.</p>}
      </div>
    </div>
  )
}