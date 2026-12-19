"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import { supabase } from "@/lib/supabase"
import { useRequireRole } from "@/lib/useRequireRole"
import LoadingSpinner from "@/components/LoadingSpinner"
import { FilterTabs, JoinCallLink, StatusBadge, type StatusFilter } from "@/components/AppointmentUI"
import { formatWhen, sortUpcomingFirst } from "@/lib/appointments"

interface Appointment {
  id: string
  scheduled_at: string
  status: string
  patient_id: string
  profiles: { full_name: string } | null
  reason: string | null
}

export default function DoctorDashboard() {
  const allowed = useRequireRole(["doctor"])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState<StatusFilter>("all")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!allowed) return
    let active = true
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        if (active) {
          setError("You must be logged in as a doctor to view this page.")
          setLoading(false)
        }
        return
      }
      const { data, error } = await supabase
        .from("appointments")
        .select(`id, scheduled_at, status, patient_id, reason, profiles ( full_name )`)
        .eq("doctor_id", user.id)
        .order("scheduled_at", { ascending: true })
      if (!active) return
      if (error) {
        setError(error.message)
      } else {
        setAppointments((data as unknown as Appointment[]) || [])
      }
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [allowed, reloadKey])

  async function updateStatus(appointmentId: string, status: string) {
    await supabase.from("appointments").update({ status }).eq("id", appointmentId)
    setReloadKey((k) => k + 1)
  }

  if (!allowed) return <LoadingSpinner label="Checking access..." />
  if (loading) return <LoadingSpinner label="Loading your appointments..." />
  if (error) return <p className="max-w-3xl mx-auto px-4 py-8 text-danger">{error}</p>

  const visible = sortUpcomingFirst(filter === "all" ? appointments : appointments.filter((a) => a.status === filter))

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 md:py-12">
      <h1 className="text-2xl md:text-3xl font-bold mb-4">Appointments</h1>
      <FilterTabs items={appointments} value={filter} onChange={setFilter} />
      <div className="space-y-3 mt-4">
        {visible.map((appt) => (
          <div
            key={appt.id}
            className="card border-l-4 border-l-primary p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="font-semibold truncate">{appt.profiles?.full_name}</p>
              <p className="text-xs text-ink/60 mt-1">{formatWhen(appt.scheduled_at)}</p>
              {appt.reason && <p className="mt-2 rounded-xl bg-tile px-3 py-2 text-sm text-ink/80">{appt.reason}</p>}
              <div className="mt-2">
                <StatusBadge status={appt.status} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {appt.status === "pending" && (
                <>
                  <button
                    onClick={() => updateStatus(appt.id, "confirmed")}
                    className="btn-animated bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-full text-sm font-medium"
                  >
                    Confirm
                  </button>
                  <button
                    onClick={() => updateStatus(appt.id, "cancelled")}
                    className="btn-animated bg-danger hover:bg-danger-dark text-white px-4 py-2 rounded-full text-sm font-medium"
                  >
                    Cancel
                  </button>
                </>
              )}
              {appt.status === "confirmed" && (
                <>
                  <Link
                    href={`/prescribe/${appt.id}?patientId=${appt.patient_id}`}
                    className="btn-animated bg-accent hover:bg-accent-dark text-white px-4 py-2 rounded-full text-sm font-medium"
                  >
                    Prescribe
                  </Link>
                  <JoinCallLink appointmentId={appt.id} />
                </>
              )}
            </div>
          </div>
        ))}
        {visible.length === 0 && (
          <p className="text-ink/60 text-sm py-6 text-center">
            {filter === "all" ? "No appointments scheduled." : `No ${filter} appointments.`}
          </p>
        )}
      </div>
    </div>
  )
}