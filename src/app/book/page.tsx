"use client"
import { useLang } from "@/lib/useLang"
import { Specialty, specialtyName } from "@/components/T"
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
  const { t, lang } = useLang()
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
      fail(t("You must be logged in to book an appointment.", "ቀጠሮ ለመያዝ መጀመሪያ ይግቡ"))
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
      fail(t("That time is no longer available. Please choose another time.", "ይህ ሰዓት ተይዟል ሌላ ሰዓት ይምረጡ"))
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
          ? t("That time was just taken. Please choose another time.", "ይህ ሰዓት አሁን ተወስዷል ሌላ ሰዓት ይምረጡ")
          : apptError?.message || t("Could not create the appointment.", "ቀጠሮውን መያዝ አልተቻለም")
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
      fail(result.error || t("Payment failed. Please try again.", "ክፍያው አልተሳካም እንደገና ይሞክሩ"))
      return
    }

    clearDraft()
    setSubmitting(false)
    setStep("done")
  }

  if (!allowed) return <LoadingSpinner label={t("Checking access...", "ፈቃድ እየተረጋገጠ ነው...")} />

  if (step === "done") {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-6 md:py-16">
        <div className="card p-6 sm:p-8 text-center">
          <h1 className="text-xl font-bold mb-2">{t("Appointment booked and paid!", "ቀጠሮው ተይዞ ክፍያ ተፈጽሟል!")}</h1>
          <p className="text-ink/70 mb-5">{t("We will notify you once the doctor confirms.", "ሐኪሙ ሲያረጋግጥ እናሳውቅዎታለን")}</p>
          <Link
            href="/my-appointments"
            className="btn-animated inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-white hover:bg-primary-dark"
          >{t("View my appointments", "ቀጠሮዎቼን ይመልከቱ")}</Link>
        </div>
      </div>
    )
  }

  if (step === "paying") {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-6 md:py-16">
        <div className="card p-8 text-center text-ink/70">{t("Processing payment...", "ክፍያ እየተፈጸመ ነው...")}</div>
      </div>
    )
  }

  const payLabel = t(`Pay ${CONSULTATION_FEE} ETB`, `${CONSULTATION_FEE} ብር ይክፈሉ`)

  if (draft) {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-6 md:py-16">
        <div className="card p-5 sm:p-8">
          <h1 className="text-2xl font-bold mb-1">{t("Confirm your appointment", "ቀጠሮዎን ያረጋግጡ")}</h1>
          <p className="text-ink/60 text-sm mb-5">{t("Prepared by the assistant. Check the details, then pay.", "በረዳቱ የተዘጋጀ ነው ዝርዝሩን አረጋግጠው ይክፈሉ")}</p>
          <dl className="space-y-2 text-sm mb-5">
            <div className="flex justify-between gap-3">
              <dt className="text-ink/60">{t("Doctor", "ሐኪም")}</dt>
              <dd className="text-right font-medium">{draft.doctorName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink/60">{t("Specialty", "ስፔሻሊቲ")}</dt>
              <dd className="text-right font-medium"><Specialty name={draft.specialty} /></dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink/60">{t("Date and time", "ቀንና ሰዓት")}</dt>
              <dd className="text-right font-medium">{formatSlot(draft.slotAt, lang)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink/60">{t("Fee", "ክፍያ")}</dt>
              <dd className="text-right font-medium">{CONSULTATION_FEE} {t("ETB", "ብር")}</dd>
            </div>
          </dl>
          <label htmlFor="draft-reason" className="mb-1.5 block text-sm font-medium">{t("What is the problem?", "ችግርዎ ምንድን ነው?")}</label>
          <textarea
            id="draft-reason"
            value={draftReason}
            onChange={(e) => setReasonOverride(e.target.value)}
            maxLength={500}
            rows={3}
            className={inputClass}
          />
          <p className="mt-1 mb-4 text-xs text-ink/50">{t("The doctor will read this before accepting your appointment.", "ሐኪሙ ቀጠሮዎን ከመቀበሉ በፊት ይህን ያነባል")}</p>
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
          >{t("Choose a different time", "ሌላ ሰዓት ይምረጡ")}</button>
        </div>
      </div>
    )
  }

  const today = todayInAddis()

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-6 md:py-16">
      <div className="card p-5 sm:p-8">
        <h1 className="text-2xl font-bold mb-1">{t("Book an Appointment", "ቀጠሮ ይያዙ")}</h1>
        <p className="text-ink/60 mb-6">{t("Consultation fee", "የምክክር ክፍያ")}: {CONSULTATION_FEE} {t("ETB", "ብር")}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!doctorId || !slotAt) {
              setError(t("Please choose a doctor, a day and a time.", "ሐኪም ቀን እና ሰዓት ይምረጡ"))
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
            <option value="">{t("Select a doctor", "ሐኪም ይምረጡ")}</option>
            {doctors.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.profiles?.full_name} - {specialtyName(doc.specialties?.name, lang)}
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
              {slotsLoading && <p className="text-sm text-ink/60">{t("Checking free times...", "ክፍት ሰዓቶች እየተፈለጉ ነው...")}</p>}
              {!slotsLoading && slots.length === 0 && (
                <p className="text-sm text-ink/60">{t("No free times on this day. Try another day.", "በዚህ ቀን ክፍት ሰዓት የለም ሌላ ቀን ይሞክሩ")}</p>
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
            <label htmlFor="reason" className="mb-1.5 block text-sm font-medium">{t("What is the problem? (optional)", "ችግርዎ ምንድን ነው? (አማራጭ)")}</label>
            <textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder={t("The doctor will read this before accepting.", "ሐኪሙ ከመቀበሉ በፊት ይህን ያነባል")}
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
            {t(`Book & Pay ${CONSULTATION_FEE} ETB`, `ይያዙና ${CONSULTATION_FEE} ብር ይክፈሉ`)}
          </button>
        </form>
      </div>
    </div>
  )
}