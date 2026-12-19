"use client"
import { useLang } from "@/lib/useLang"
import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useRequireRole } from "@/lib/useRequireRole"
import LoadingSpinner from "@/components/LoadingSpinner"
import { FilterTabs, JoinCallLink, StatusBadge, type StatusFilter } from "@/components/AppointmentUI"
import AppointmentActions from "@/components/AppointmentActions"
import { Specialty } from "@/components/T"
import { formatWhen, sortUpcomingFirst } from "@/lib/appointments"

interface Appointment {
  id: string
  scheduled_at: string
  status: string
  doctor_id: string
  doctors: { profiles: { full_name: string } | null; specialties: { name: string } | null } | null
}

export default function MyAppointmentsPage() {
  const allowed = useRequireRole(["patient"])
  const { t } = useLang()
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState<StatusFilter>("all")

  useEffect(() => {
    if (!allowed) return
    let active = true
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        if (active) setLoading(false)
        return
      }
      const { data, error } = await supabase
        .from("appointments")
        .select(`id, scheduled_at, status, doctor_id, doctors ( profiles ( full_name ), specialties ( name ) )`)
        .eq("patient_id", user.id)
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
  }, [allowed])

  if (!allowed) return <LoadingSpinner label={t("Checking access...", "ፈቃድ እየተረጋገጠ ነው...")} />
  if (loading) return <LoadingSpinner label={t("Loading your appointments...", "ቀጠሮዎችዎ እየተጫኑ ነው...")} />
  if (error) return <p className="max-w-3xl mx-auto px-4 py-8 text-danger">{error}</p>

  const visible = sortUpcomingFirst(filter === "all" ? appointments : appointments.filter((a) => a.status === filter))

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 md:py-12">
      <h1 className="text-2xl md:text-3xl font-bold mb-4">{t("My Appointments", "ቀጠሮዎቼ")}</h1>
      <FilterTabs items={appointments} value={filter} onChange={setFilter} />
      <div className="space-y-3 mt-4">
        {visible.map((appt) => (
          <div key={appt.id} className="card border-l-4 border-l-primary p-4 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold truncate">{appt.doctors?.profiles?.full_name}</p>
              <p className="text-sm text-primary truncate"><Specialty name={appt.doctors?.specialties?.name} /></p>
              <p className="text-xs text-ink/60 mt-1">{formatWhen(appt.scheduled_at, t("en-US", "am-ET"))}</p>
              <div className="mt-2">
                <StatusBadge status={appt.status} />
              </div>
              <AppointmentActions
                id={appt.id}
                doctorId={appt.doctor_id}
                scheduledAt={appt.scheduled_at}
                status={appt.status}
                onChanged={(patch) =>
                  setAppointments((list) => list.map((a) => (a.id === appt.id ? { ...a, ...patch } : a)))
                }
              />
            </div>
            {appt.status === "confirmed" && <JoinCallLink appointmentId={appt.id} />}
          </div>
        ))}
        {visible.length === 0 && (
          <p className="text-ink/60 text-sm py-6 text-center">
            {filter === "all" ? t("No appointments yet.", "እስካሁን ቀጠሮ የለም") : t(`No ${filter} appointments.`, "በዚህ ምድብ ቀጠሮ የለም")}
          </p>
        )}
      </div>
    </div>
  )
}