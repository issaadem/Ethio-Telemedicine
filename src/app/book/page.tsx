"use client"
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react"
import Link from "next/link"
import { CalendarDays, Check, Loader2, Stethoscope } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useRequireRole } from "@/lib/useRequireRole"
import { useLang } from "@/lib/useLang"
import LoadingSpinner from "@/components/LoadingSpinner"
import DoctorTypePicker from "@/components/DoctorTypePicker"
import DatePicker from "@/components/DatePicker"
import { addDaysISO, dateInAddis, formatDay, todayInAddis } from "@/lib/ethioDate"
import { fetchAvailableDays, UNAVAILABLE_AM, UNAVAILABLE_EN } from "@/lib/bookingAvailability"
import { timeLabels } from "@/lib/slotTime"
import { specialtyLabel } from "@/lib/specialties"
import { doctorLabel } from "@/lib/doctorName"
import { namesForType } from "@/lib/doctorTypes"
import {
  clearDraft,
  getDraftSnapshot,
  getServerDraftSnapshot,
  parseDraft,
  subscribeDraft,
} from "@/lib/bookingDraft"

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

type Step = "form" | "done"

const inputClass =
  "w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-ink transition-colors focus:border-primary focus:outline-none"

function scrollToId(id: string) {
  if (typeof window === "undefined" || !window.matchMedia("(max-width: 1023px)").matches) return
  window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80)
}

function StepHeading({ n, children }: { n: number; children: ReactNode }) {
  return (
    <h2 className="mb-3 flex items-center gap-2.5 text-[15px] font-bold">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold">{n}</span>
      {children}
    </h2>
  )
}

export default function BookAppointmentPage() {
  const allowed = useRequireRole(["patient"])
  const { lang, t } = useLang()
  const rawDraft = useSyncExternalStore(subscribeDraft, getDraftSnapshot, getServerDraftSnapshot)
  const draft = useMemo(() => parseDraft(rawDraft), [rawDraft])

  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [typeId, setTypeId] = useState("")
  const [otherName, setOtherName] = useState("")
  const [doctorId, setDoctorId] = useState("")
  const [day, setDay] = useState("")
  const [slotAt, setSlotAt] = useState("")
  const [reason, setReason] = useState("")
  const [reasonOverride, setReasonOverride] = useState<string | null>(null)
  const [slotResult, setSlotResult] = useState<{ key: string; slots: string[] } | null>(null)
  const [daysResult, setDaysResult] = useState<{ doctorId: string; days: Set<string> } | null>(null)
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

  useEffect(() => {
    if (!doctorId) return
    let active = true
    fetchAvailableDays(doctorId).then((days) => {
      if (!active || !days) return
      setDaysResult({ doctorId, days: new Set(days) })
    })
    return () => {
      active = false
    }
  }, [doctorId])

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

  const specialtyNames = useMemo(
    () => Array.from(new Set(doctors.map((d) => d.specialties?.name ?? "").filter(Boolean))),
    [doctors]
  )

  const visibleDoctors = useMemo(() => {
    if (typeId) {
      const names = namesForType(typeId, specialtyNames)
      if (names.length === 0) return doctors
      return doctors.filter((d) => names.includes(d.specialties?.name ?? ""))
    }
    if (otherName) return doctors.filter((d) => d.specialties?.name === otherName)
    return []
  }, [typeId, otherName, doctors, specialtyNames])

  const typeChosen = typeId !== "" || otherName !== ""
  const daysLoading = doctorId !== "" && daysResult?.doctorId !== doctorId
  const availableDates = daysResult?.doctorId === doctorId ? daysResult.days : null
  const dayUnavailable = availableDates !== null && day !== "" && !availableDates.has(day)
  const slotsLoading = slotKey !== "" && !dayUnavailable && slotResult?.key !== slotKey
  const slots = dayUnavailable ? [] : slotResult?.key === slotKey ? slotResult.slots : []
  const draftReason = reasonOverride ?? draft?.reason ?? ""
  const selectedDoctor = doctors.find((d) => d.id === doctorId)

  function resetChoice() {
    setDoctorId("")
    setDay("")
    setSlotAt("")
    setError("")
  }

  function fail(message: string) {
    setError(message)
    setSubmitting(false)
    setStep("form")
  }

  async function confirmBooking(target: BookingTarget) {
    if (submitting) return
    setError("")
    setSubmitting(true)

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      fail(t("You must be logged in to book an appointment.", "ቀጠሮ ለመያዝ መጀመሪያ መግባት አለብዎት\u1362"))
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
      fail(t(UNAVAILABLE_EN, UNAVAILABLE_AM))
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
          ? t(UNAVAILABLE_EN, UNAVAILABLE_AM)
          : apptError?.message || t("Could not create the appointment.", "ቀጠሮውን መያዝ አልተቻለም\u1362")
      )
      return
    }

    clearDraft()
    setSubmitting(false)
    setStep("done")
  }

  if (!allowed) return <LoadingSpinner label={t("Checking access...", "እየተፈተሸ ነው...")} />

  if (step === "done") {
    return (
      <div className="mx-auto max-w-md px-4 py-8 sm:px-6 md:py-16">
        <div className="card p-6 text-center sm:p-8">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success">
            <Check className="h-7 w-7" />
          </span>
          <h1 className="mb-2 text-xl font-bold">{t("Appointment booked!", "ቀጠሮዎ ተይዟል!")}</h1>
          <p className="mb-5 text-ink/70">
            {t("We will notify you once the doctor confirms.", "ሐኪሙ ሲያረጋግጥ እናሳውቅዎታለን\u1362")}
          </p>
          <Link
            href="/my-appointments"
            className="btn-animated inline-block rounded-full bg-primary px-6 py-3 text-sm font-semibold hover:bg-primary-dark"
          >
            {t("View my appointments", "ቀጠሮዎቼን ይመልከቱ")}
          </Link>
        </div>
      </div>
    )
  }

  if (draft) {
    const lbl = timeLabels(draft.slotAt, lang)
    return (
      <div className="mx-auto max-w-lg px-4 py-6 sm:px-6 md:py-12">
        <div className="card p-5 sm:p-8">
          <h1 className="mb-1 text-2xl font-bold">{t("Confirm your appointment", "ቀጠሮዎን ያረጋግጡ")}</h1>
          <p className="mb-5 text-sm text-ink/60">
            {t("Prepared by the assistant. Check the details, then confirm.", "በረዳቱ የተዘጋጀ ነው\u1362 ዝርዝሩን አይተው ያረጋግጡ\u1362")}
          </p>
          <dl className="mb-5 space-y-3 rounded-2xl bg-tile p-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-ink/60">{t("Doctor", "ሐኪም")}</dt>
              <dd className="text-right font-semibold">{doctorLabel(draft.doctorName, lang)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink/60">{t("Doctor type", "የሐኪም ዓይነት")}</dt>
              <dd className="text-right font-semibold">{specialtyLabel(draft.specialty, lang)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink/60">{t("Date and time", "ቀን እና ሰዓት")}</dt>
              <dd className="text-right font-semibold">
                {formatDay(draft.slotAt, lang)}
                <span className="block">
                  {lbl.primary}
                  {lbl.secondary && <span className="font-normal text-ink/60"> ({lbl.secondary})</span>}
                </span>
              </dd>
            </div>
          </dl>
          <label htmlFor="draft-reason" className="mb-1.5 block text-sm font-semibold">
            {t("What is the problem?", "ችግርዎ ምንድነው?")}
          </label>
          <textarea
            id="draft-reason"
            value={draftReason}
            onChange={(e) => setReasonOverride(e.target.value)}
            maxLength={500}
            rows={3}
            className={inputClass}
          />
          <p className="mb-4 mt-1 text-xs text-ink/50">
            {t(
              "The doctor will read this before accepting your appointment.",
              "ሐኪሙ ቀጠሮውን ከመቀበሉ በፊት ይህንን ያነባል\u1362"
            )}
          </p>
          {error && (
            <p role="alert" className="mb-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={submitting}
            onClick={() => confirmBooking({ doctorId: draft.doctorId, slotAt: draft.slotAt, reason: draftReason })}
            className="btn-animated flex w-full items-center justify-center gap-2 rounded-full bg-primary p-3.5 font-semibold hover:bg-primary-dark disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("Confirm appointment", "ቀጠሮውን ያረጋግጡ")}
          </button>
          <button
            type="button"
            onClick={() => {
              clearDraft()
              setReasonOverride(null)
              setError("")
            }}
            className="mt-3 w-full text-center text-sm font-semibold text-primary hover:underline"
          >
            {t("Choose a different time", "ሌላ ሰዓት ይምረጡ")}
          </button>
        </div>
      </div>
    )
  }

  const today = todayInAddis()
  const chosenLabel = slotAt ? timeLabels(slotAt, lang) : null
  const noDaysAtAll = availableDates !== null && availableDates.size === 0

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 pb-28 sm:px-6 md:py-9">
      <header className="mb-5 md:mb-7">
        <h1 className="text-2xl font-bold md:text-3xl">{t("Book an Appointment", "ቀጠሮ ይያዙ")}</h1>
        <p className="mt-1 text-sm text-ink/60">
          {t(
            "Choose what you need, then a doctor, a day and a time.",
            "የሚፈልጉትን\u1363 ከዚያ ሐኪም\u1363 ቀን እና ሰዓት ይምረጡ\u1362"
          )}
        </p>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!doctorId || !slotAt) {
            setError(t("Please choose a doctor, a day and a time.", "እባክዎ ሐኪም\u1363 ቀን እና ሰዓት ይምረጡ\u1362"))
            return
          }
          confirmBooking({ doctorId, slotAt, reason })
        }}
        className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start"
      >
        <div className="card space-y-6 p-4 sm:p-6">
          <section>
            <StepHeading n={1}>{t("What do you need?", "ምን ይፈልጋሉ?")}</StepHeading>
            <DoctorTypePicker
              specialties={specialtyNames}
              selectedId={typeId}
              selectedOther={otherName}
              onPickType={(id) => {
                setTypeId(id)
                setOtherName("")
                resetChoice()
                scrollToId("doctors-section")
              }}
              onPickOther={(name) => {
                setOtherName(name)
                setTypeId("")
                resetChoice()
                scrollToId("doctors-section")
              }}
              lang={lang}
            />
            <button
              type="button"
              onClick={() => {
                setTypeId("all")
                setOtherName("")
                resetChoice()
                scrollToId("doctors-section")
              }}
              className="mt-3 text-sm font-semibold text-primary hover:underline"
            >
              {t("Show all doctors", "ሁሉንም ሐኪሞች አሳይ")}
            </button>
          </section>

          {typeChosen && (
            <section id="doctors-section" className="scroll-mt-24">
              <StepHeading n={2}>{t("Choose a doctor", "ሐኪም ይምረጡ")}</StepHeading>
              {visibleDoctors.length === 0 ? (
                <p className="text-sm text-ink/60">{t("No doctors found.", "ሐኪም አልተገኘም\u1362")}</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {visibleDoctors.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setDoctorId(d.id)
                        setDay("")
                        setSlotAt("")
                        setError("")
                        scrollToId("schedule-section")
                      }}
                      aria-pressed={doctorId === d.id}
                      className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-colors ${
                        doctorId === d.id ? "border-primary bg-primary/10" : "border-border bg-surface hover:border-primary"
                      }`}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile">
                        <Stethoscope className="h-5 w-5 text-primary" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{doctorLabel(d.profiles?.full_name, lang)}</span>
                        <span className="block truncate text-xs text-primary">
                          {specialtyLabel(d.specialties?.name ?? "", lang)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        <div
          id="schedule-section"
          className={`card scroll-mt-24 p-4 sm:p-6 lg:sticky lg:top-6 ${selectedDoctor ? "" : "hidden lg:block"}`}
        >
          {!selectedDoctor ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tile">
                <CalendarDays className="h-7 w-7 text-primary" />
              </span>
              <p className="max-w-[16rem] text-sm text-ink/60">
                {t("Choose a doctor to see the free days and times.", "ነጻ ቀናትንና ሰዓቶችን ለማየት ሐኪም ይምረጡ\u1362")}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center gap-3 rounded-2xl bg-tile px-3 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface">
                  <Stethoscope className="h-5 w-5 text-primary" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{doctorLabel(selectedDoctor.profiles?.full_name, lang)}</span>
                  <span className="block truncate text-xs text-primary">
                    {specialtyLabel(selectedDoctor.specialties?.name ?? "", lang)}
                  </span>
                </span>
              </div>

              <section>
                <StepHeading n={3}>{t("Choose a day", "ቀን ይምረጡ")}</StepHeading>
                <DatePicker
                  key={selectedDoctor.id}
                  inline
                  value={day}
                  min={today}
                  max={addDaysISO(today, 30)}
                  availableDates={availableDates}
                  availabilityLoading={daysLoading}
                  onChange={(v) => {
                    setDay(v)
                    setSlotAt("")
                    setError("")
                  }}
                />
                {noDaysAtAll && (
                  <div role="status" className="mt-3 space-y-2 rounded-2xl border border-accent/40 bg-peach/60 p-3.5 text-sm text-ink">
                    <p>{t(UNAVAILABLE_EN, UNAVAILABLE_AM)}</p>
                    <button
                      type="button"
                      onClick={() => {
                        resetChoice()
                        scrollToId("doctors-section")
                      }}
                      className="font-semibold text-primary hover:underline"
                    >
                      {t("Choose another doctor", "ሌላ ሐኪም ይምረጡ")}
                    </button>
                  </div>
                )}
              </section>

              {day && (
                <section>
                  <StepHeading n={4}>{t("Choose a time", "ሰዓት ይምረጡ")}</StepHeading>
                  {slotsLoading && (
                    <p className="flex items-center gap-2 text-sm text-ink/60">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t("Checking free times...", "ነጻ ሰዓቶችን እየፈለግኩ ነው...")}
                    </p>
                  )}
                  {!slotsLoading && slots.length === 0 && !noDaysAtAll && (
                    <div role="status" className="space-y-2 rounded-2xl border border-accent/40 bg-peach/60 p-3.5 text-sm text-ink">
                      <p>{t(UNAVAILABLE_EN, UNAVAILABLE_AM)}</p>
                      <button
                        type="button"
                        onClick={() => {
                          resetChoice()
                          scrollToId("doctors-section")
                        }}
                        className="font-semibold text-primary hover:underline"
                      >
                        {t("Choose another doctor", "ሌላ ሐኪም ይምረጡ")}
                      </button>
                    </div>
                  )}
                  {!slotsLoading && slots.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
                      {slots.map((at) => {
                        const label = timeLabels(at, lang)
                        const chosen = slotAt === at
                        return (
                          <button
                            key={at}
                            type="button"
                            onClick={() => setSlotAt(at)}
                            aria-pressed={chosen}
                            className={`rounded-xl border px-1 py-2 text-center transition-colors ${
                              chosen ? "border-primary bg-primary" : "border-border bg-surface hover:border-primary"
                            }`}
                          >
                            <span className="block text-sm font-semibold">{label.primary}</span>
                            {label.secondary && (
                              <span className={`block text-[11px] ${chosen ? "opacity-80" : "text-ink/50"}`}>
                                ({label.secondary})
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </section>
              )}

              {slotAt && chosenLabel && (
                <section className="space-y-3">
                  <div className="rounded-2xl bg-peach px-4 py-3 text-sm">
                    <p className="font-semibold">{formatDay(slotAt, lang)}</p>
                    <p>
                      {chosenLabel.primary}
                      {chosenLabel.secondary && <span className="text-ink/60"> ({chosenLabel.secondary})</span>}
                    </p>
                  </div>
                  <div>
                    <label htmlFor="reason" className="mb-1.5 block text-sm font-semibold">
                      {t("What is the problem? (optional)", "ችግርዎ ምንድነው? (አማራጭ)")}
                    </label>
                    <textarea
                      id="reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      maxLength={500}
                      rows={3}
                      placeholder={t("The doctor will read this before accepting.", "ሐኪሙ ከመቀበሉ በፊት ይህንን ያነባል\u1362")}
                      className={inputClass}
                    />
                  </div>
                </section>
              )}

              {error && (
                <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !slotAt}
                className="btn-animated flex w-full items-center justify-center gap-2 rounded-full bg-primary p-3.5 font-semibold hover:bg-primary-dark disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("Confirm appointment", "ቀጠሮውን ያረጋግጡ")}
              </button>
            </div>
          )}
        </div>
      </form>
    </div>
  )
}