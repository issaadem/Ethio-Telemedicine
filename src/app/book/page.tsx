"use client"
import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { processPayment } from "@/lib/payments"
import { useRequireRole } from "@/lib/useRequireRole"
import LoadingSpinner from "@/components/LoadingSpinner"
import { addDaysISO, dateInAddis, formatSlot, formatTime, todayInAddis } from "@/lib/ethioDate"
import {
  clearDraft,
  getDraftSnapshot,
  getServerDraftSnapshot,
  parseDraft,
  subscribeDraft,
} from "@/lib/bookingDraft"
import { CONSULTATION_FEE } from "@/lib/bookingTypes"

interface Doctor {
  id: string
  profiles: { full_name: string } | null
  specialties: { name: string } | null
}

interface BookingTarget {
  doctorId: string
  slotAt: string
  reason: string
}

type Step = "form" | "paying" | "done"

const inputClass =
  "w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-ink transition-colors focus:border-primary focus:outline-none"

export default function BookAppointmentPage() {
  const allowed = useRequireRole(["patient"])
  const rawDraft = useSyncExternalStore(subscribeDraft, getDraftSnapshot, getServerDraftSnapshot)
  const draft = useMemo(() => parseDraft(rawDraft), [rawDraft])

  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [doctorId, setDoctorId] = useState("")
  const [day, setDay] = useState("")
  const [slotAt, setSlotAt] = useState("")
  const [reason, setReason] = useState("")
  const [reasonOverride, setReasonOverride] = useState<string | null>(null)
  const [slotResult, setSlotResult] = useState<{ key: string; slots: string[] } | null>(null)
  const [error, setError] = useState("")
  const [step, setStep] = useState<Step>("form")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!allowed) return
    let active = true
    supabase
      .from("doctors")
      .select(`id, profiles ( full_name ), specialties ( name )`)
      .then(({ data }) => {
        if (active) setDoctors((data as unknown as Doctor[]) || [])
      })
    return () => {
      active = false
    }
  }, [allowed])

  const slotKey = doctorId && day ? `${doctorId}|${day}` : ""

  useEffect(() => {
    if (!slotKey) return
    let active = true
    const [id, date] = slotKey.split("|")
    supabase.rpc("get_available_slots", { p_doctor_id: id, p_day: date }).then(({ data }) => {
      if (!active) return
      const rows = (data as { slot_at: string }[] | null) ?? []
      setSlotResult({ key: slotKey, slots: rows.map((r) => r.slot_at) })
    })
    return () => {
      active = false
    }
  }, [slotKey])

  const slotsLoading = slotKey !== "" && slotResult?.key !== slotKey
  const slots = slotResult?.key === slotKey ? slotResult.slots : []
  const draftReason = reasonOverride ?? draft?.reason ?? ""

  function fail(message: string) {
    setError(message)
    setSubmitting(false)
    setStep("form")
  }

  async function bookAndPay(target: BookingTarget) {
    if (submitting) return
    setError("")
    setSubmitting(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      fail("You must be logged in to book an appointment.")
      return
    }

    const when = new Date(target.slotAt)
    const { data: free } = await supabase.rpc("get_available_slots", {
      p_doctor_id: target.doctorId,
      p_day: dateInAddis(when),
    })
    const stillFree = ((free as { slot_at: string }[] | null) ?? []).some(
      (r) => new Date(r.slot_at).getTime() === when.getTime()
    )
    if (!stillFree) {
      fail("That time is no longer available. Please choose another time.")
      return
    }

    const { data: appointment, error: apptError } = await supabase
      .from("appointments")
      .insert({
        patient_id: user.id,
        doctor_id: target.doctorId,
        scheduled_at: when.toISOString(),
        status: "pending",
        reason: target.reason.trim() || null,
      })
      .select("id")
      .single()

    if (apptError || !appointment) {
      fail(
        apptError?.code === "23505"
          ? "That time was just taken. Please choose another time."
          : apptError?.message || "Could not create the appointment."
      )
      return
    }

    setStep("paying")

    const result = await processPayment({
      appointmentId: appointment.id,
      patientId: user.id,
      amount: CONSULTATION_FEE,
    })

    if (!result.success) {
      await supabase.from("appointments").update({ status: "cancelled" }).eq("id", appointment.id)
      fail(result.error || "Payment failed. Please try again.")
      return
    }

    clearDraft()
    setSubmitting(false)
    setStep("done")
  }

  if (!allowed) return <LoadingSpinner label="Checking access..." />

  if (step === "done") {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-6 md:py-16">
        <div className="card p-6 sm:p-8 text-center">
          <h1 className="text-xl font-bold mb-2">Appointment booked and paid!</h1>
          <p className="text-ink/70 mb-5">We will notify you once the doctor confirms.</p>
          <Link
            href="/my-appointments"
            className="btn-animated inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-white hover:bg-primary-dark"
          >
            View my appointments
          </Link>
        </div>
      </div>
    )
  }

  if (step === "paying") {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-6 md:py-16">
        <div className="card p-8 text-center text-ink/70">Processing payment...</div>
      </div>
    )
  }

  const payLabel = `Pay ${CONSULTATION_FEE} ETB`

  if (draft) {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-6 md:py-16">
        <div className="card p-5 sm:p-8">
          <h1 className="text-2xl font-bold mb-1">Confirm your appointment</h1>
          <p className="text-ink/60 text-sm mb-5">Prepared by the assistant. Check the details, then pay.</p>
          <dl className="space-y-2 text-sm mb-5">
            <div className="flex justify-between gap-3">
              <dt className="text-ink/60">Doctor</dt>
              <dd className="text-right font-medium">{draft.doctorName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink/60">Specialty</dt>
              <dd className="text-right font-medium">{draft.specialty}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink/60">Date and time</dt>
              <dd className="text-right font-medium">{formatSlot(draft.slotAt, "en")}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink/60">Fee</dt>
              <dd className="text-right font-medium">{CONSULTATION_FEE} ETB</dd>
            </div>
          </dl>
          <label htmlFor="draft-reason" className="mb-1.5 block text-sm font-medium">
            What is the problem?
          </label>
          <textarea
            id="draft-reason"
            value={draftReason}
            onChange={(e) => setReasonOverride(e.target.value)}
            maxLength={500}
            rows={3}
            className={inputClass}
          />
          <p className="mt-1 mb-4 text-xs text-ink/50">The doctor will read this before accepting your appointment.</p>
          {error && (
            <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={submitting}
            onClick={() => bookAndPay({ doctorId: draft.doctorId, slotAt: draft.slotAt, reason: draftReason })}
            className="btn-animated flex w-full items-center justify-center gap-2 rounded-full bg-primary p-3.5 font-medium text-white hover:bg-primary-dark disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {payLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              clearDraft()
              setReasonOverride(null)
              setError("")
            }}
            className="mt-3 w-full text-center text-sm text-primary hover:underline"
          >
            Choose a different time
          </button>
        </div>
      </div>
    )
  }

  const today = todayInAddis()

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-6 md:py-16">
      <div className="card p-5 sm:p-8">
        <h1 className="text-2xl font-bold mb-1">Book an Appointment</h1>
        <p className="text-ink/60 mb-6">Consultation fee: {CONSULTATION_FEE} ETB</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!doctorId || !slotAt) {
              setError("Please choose a doctor, a day and a time.")
              return
            }
            bookAndPay({ doctorId, slotAt, reason })
          }}
          className="space-y-4"
        >
          <select
            value={doctorId}
            onChange={(e) => {
              setDoctorId(e.target.value)
              setSlotAt("")
            }}
            className={inputClass}
            required
          >
            <option value="">Select a doctor</option>
            {doctors.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.profiles?.full_name} - {doc.specialties?.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={day}
            min={today}
            max={addDaysISO(today, 30)}
            onChange={(e) => {
              setDay(e.target.value)
              setSlotAt("")
            }}
            className={inputClass}
            required
          />
          {doctorId && day && (
            <div>
              {slotsLoading && <p className="text-sm text-ink/60">Checking free times...</p>}
              {!slotsLoading && slots.length === 0 && (
                <p className="text-sm text-ink/60">No free times on this day. Try another day.</p>
              )}
              {!slotsLoading && slots.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {slots.map((at) => (
                    <button
                      key={at}
                      type="button"
                      onClick={() => setSlotAt(at)}
                      aria-pressed={slotAt === at}
                      className={`rounded-xl border py-2 text-sm font-medium transition-colors ${
                        slotAt === at
                          ? "border-primary bg-primary text-white"
                          : "border-border bg-surface hover:border-primary"
                      }`}
                    >
                      {formatTime(at)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div>
            <label htmlFor="reason" className="mb-1.5 block text-sm font-medium">
              What is the problem? (optional)
            </label>
            <textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="The doctor will read this before accepting."
              className={inputClass}
            />
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting || !slotAt}
            className="btn-animated flex w-full items-center justify-center gap-2 rounded-full bg-primary p-3.5 font-medium text-white hover:bg-primary-dark disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {"Book & " + payLabel}
          </button>
        </form>
      </div>
    </div>
  )
}