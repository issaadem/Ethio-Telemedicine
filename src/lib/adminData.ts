import { supabase } from "@/lib/supabase"

export interface AdminProfileRow {
  id: string
  full_name: string
  phone: string | null
  role: string
  created_at: string
}

export interface AdminDoctorMeta {
  id: string
  bio: string | null
  specialties: { name: string } | null
}

export interface AdminRawAppointment {
  id: string
  scheduled_at: string
  created_at: string
  status: string
  reason: string | null
  patient_id: string
  doctor_id: string
}

export interface AdminRawPayment {
  id: string
  appointment_id: string
  patient_id: string
  amount: number
  currency: string
  provider: string
  status: string
  created_at: string
}

export interface AdminEnrichedAppointment extends AdminRawAppointment {
  patientName: string
  patientPhone: string | null
  doctorName: string
  specialty: string
}

export interface AdminEnrichedPayment extends AdminRawPayment {
  patientName: string
  doctorId: string
  doctorName: string
  specialty: string
  appointmentScheduledAt: string | null
  appointmentStatus: string | null
}

export interface AdminDoctorSummary {
  id: string
  name: string
  phone: string | null
  specialty: string
  bio: string | null
  joinedAt: string
  total: number
  pending: number
  confirmed: number
  completed: number
  cancelled: number
  revenue: number
}

export interface AdminPatientSummary {
  id: string
  name: string
  phone: string | null
  joinedAt: string
  total: number
  upcoming: number
  completed: number
  spent: number
}

export interface AdminHospitalData {
  profiles: AdminProfileRow[]
  doctorMetas: AdminDoctorMeta[]
  appointments: AdminEnrichedAppointment[]
  payments: AdminEnrichedPayment[]
  doctors: AdminDoctorSummary[]
  patients: AdminPatientSummary[]
  specialties: string[]
}

export async function fetchAdminHospitalData(): Promise<{ data?: AdminHospitalData; error?: string }> {
  const [profilesRes, doctorsRes, apptsRes, paymentsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, phone, role, created_at")
      .order("created_at", { ascending: false }),
    supabase.from("doctors").select("id, bio, specialties ( name )"),
    supabase
      .from("appointments")
      .select("id, scheduled_at, created_at, status, reason, patient_id, doctor_id")
      .order("created_at", { ascending: false }),
    supabase
      .from("payments")
      .select("id, appointment_id, patient_id, amount, currency, provider, status, created_at")
      .order("created_at", { ascending: false }),
  ])

  if (profilesRes.error) return { error: profilesRes.error.message }
  if (apptsRes.error) return { error: apptsRes.error.message }

  const profiles = (profilesRes.data as AdminProfileRow[] | null) ?? []
  const doctorMetas = (doctorsRes.data as unknown as AdminDoctorMeta[] | null) ?? []
  const rawAppointments = (apptsRes.data as AdminRawAppointment[] | null) ?? []
  const rawPayments = (paymentsRes.data as AdminRawPayment[] | null) ?? []

  const profileMap = new Map<string, AdminProfileRow>()
  for (const p of profiles) profileMap.set(p.id, p)

  const metaMap = new Map<string, AdminDoctorMeta>()
  for (const d of doctorMetas) metaMap.set(d.id, d)

  const appointments: AdminEnrichedAppointment[] = rawAppointments.map((a) => {
    const patient = profileMap.get(a.patient_id)
    const doctor = profileMap.get(a.doctor_id)
    return {
      ...a,
      patientName: patient?.full_name || "Patient",
      patientPhone: patient?.phone ?? null,
      doctorName: doctor?.full_name || "Doctor",
      specialty: metaMap.get(a.doctor_id)?.specialties?.name || "",
    }
  })

  const apptMap = new Map<string, AdminEnrichedAppointment>()
  for (const a of appointments) apptMap.set(a.id, a)

  const payments: AdminEnrichedPayment[] = rawPayments.map((p) => {
    const appt = apptMap.get(p.appointment_id)
    const patient = profileMap.get(p.patient_id)
    return {
      ...p,
      amount: Number(p.amount || 0),
      patientName: patient?.full_name || appt?.patientName || "Patient",
      doctorId: appt?.doctor_id || "",
      doctorName: appt?.doctorName || "Doctor",
      specialty: appt?.specialty || "",
      appointmentScheduledAt: appt?.scheduled_at ?? null,
      appointmentStatus: appt?.status ?? null,
    }
  })

  const now = Date.now()

  const doctors: AdminDoctorSummary[] = profiles
    .filter((p) => p.role === "doctor")
    .map((p) => {
      const mine = appointments.filter((a) => a.doctor_id === p.id)
      const meta = metaMap.get(p.id)
      const revenue = payments
        .filter((pay) => pay.doctorId === p.id && pay.status === "paid")
        .reduce((sum, pay) => sum + pay.amount, 0)
      return {
        id: p.id,
        name: p.full_name,
        phone: p.phone,
        specialty: meta?.specialties?.name ?? "",
        bio: meta?.bio ?? null,
        joinedAt: p.created_at,
        total: mine.length,
        pending: mine.filter((a) => a.status === "pending").length,
        confirmed: mine.filter((a) => a.status === "confirmed" && new Date(a.scheduled_at).getTime() >= now).length,
        completed: mine.filter((a) => a.status === "completed").length,
        cancelled: mine.filter((a) => a.status === "cancelled").length,
        revenue,
      }
    })

  const patients: AdminPatientSummary[] = profiles
    .filter((p) => p.role === "patient")
    .map((p) => {
      const mine = appointments.filter((a) => a.patient_id === p.id)
      const spent = payments
        .filter((pay) => pay.patient_id === p.id && pay.status === "paid")
        .reduce((sum, pay) => sum + pay.amount, 0)
      return {
        id: p.id,
        name: p.full_name,
        phone: p.phone,
        joinedAt: p.created_at,
        total: mine.length,
        upcoming: mine.filter(
          (a) => (a.status === "pending" || a.status === "confirmed") && new Date(a.scheduled_at).getTime() >= now
        ).length,
        completed: mine.filter((a) => a.status === "completed").length,
        spent,
      }
    })

  const specialties = Array.from(
    new Set(doctorMetas.map((d) => d.specialties?.name ?? "").filter(Boolean))
  ).sort()

  return {
    data: {
      profiles,
      doctorMetas,
      appointments,
      payments,
      doctors,
      patients,
      specialties,
    },
  }
}
