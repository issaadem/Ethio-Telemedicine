"use client"
import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import DatePicker from "@/components/DatePicker"
import { useLang } from "@/lib/useLang"
import { isUpcoming } from "@/lib/appointments"
import { addDaysISO, formatTime, todayInAddis } from "@/lib/ethioDate"

interface Props {
  id: string
  doctorId: string
  scheduledAt: string
  status: string
  onChanged: (patch: { status?: string; scheduled_at?: string }) => void
}

export default function AppointmentActions({ id, doctorId, scheduledAt, status, onChanged }: Props) {
  const { t, lang } = useLang()
  const [mode, setMode] = useState<"none" | "cancel" | "edit">("none")
  const [day, setDay] = useState("")
  const [slotAt, setSlotAt] = useState("")
  const [slotResult, setSlotResult] = useState<{ key: string; slots: string[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const slotKey = mode === "edit" && day ? day : ""

  useEffect(() => {
    if (!slotKey) return
    let active = true
    supabase.rpc("get_available_slots", { p_doctor_id: doctorId, p_day: slotKey }).then(({ data }) => {
      if (!active) return
      const rows = (data as { slot_at: string }[] | null) ?? []
      setSlotResult({ key: slotKey, slots: rows.map((r) => r.slot_at) })
    })
    return () => {
      active = false
    }
  }, [slotKey, doctorId])

  if ((status !== "pending" && status !== "confirmed") || !isUpcoming(scheduledAt)) return null

  const loading = slotKey !== "" && slotResult?.key !== slotKey
  const slots = slotResult?.key === slotKey ? slotResult.slots : []

  function close() {
    setMode("none")
    setDay("")
    setSlotAt("")
    setError("")
  }

  async function cancelAppointment() {
    setBusy(true)
    setError("")
    const { data, error: err } = await supabase.from("appointments").update({ status: "cancelled" }).eq("id", id).select("id")
    setBusy(false)
    if (err || !data || data.length === 0) {
      setError(t("Could not cancel. Please try again.", "ቀጠሮውን መሰረዝ አልተቻለም እንደገና ይሞክሩ"))
      return
    }
    close()
    onChanged({ status: "cancelled" })
  }

  async function saveNewTime() {
    if (!slotAt) return
    setBusy(true)
    setError("")
    const { data, error: err } = await supabase
      .from("appointments")
      .update({ scheduled_at: slotAt, status: "pending" })
      .eq("id", id)
      .select("id")
    setBusy(false)
    if (err || !data || data.length === 0) {
      setError(
        err?.code === "23505"
          ? t("That time was just taken. Please choose another time.", "ይህ ሰዓት አሁን ተወስዷል ሌላ ሰዓት ይምረጡ")
          : t("Could not change the time. Please try again.", "ሰዓቱን መቀየር አልተቻለም እንደገና ይሞክሩ")
      )
      return
    }
    close()
    onChanged({ status: "pending", scheduled_at: slotAt })
  }

  const today = todayInAddis()
  const small = "btn-animated rounded-full px-4 py-2 text-sm font-medium"

  return (
    <div className="mt-3">
      {mode === "none" && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMode("edit")} className={`${small} border border-primary text-primary hover:bg-primary/10`}>
            {t("Edit", "ቀይር")}
          </button>
          <button type="button" onClick={() => setMode("cancel")} className={`${small} border border-border text-danger hover:bg-danger-soft`}>
            {t("Cancel", "ሰርዝ")}
          </button>
        </div>
      )}

      {mode === "cancel" && (
        <div className="rounded-xl bg-tile p-3">
          <p className="mb-3 text-sm">{t("Cancel this appointment?", "ይህን ቀጠሮ ሊሰርዙ ነው?")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={cancelAppointment} className={`${small} flex items-center gap-2 bg-danger text-white hover:bg-danger-dark disabled:opacity-60`}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("Yes, cancel", "አዎ ሰርዝ")}
            </button>
            <button type="button" onClick={close} className={`${small} border border-border hover:bg-surface`}>
              {t("Keep it", "አቆየዋለሁ")}
            </button>
          </div>
        </div>
      )}

      {mode === "edit" && (
        <div className="space-y-3 rounded-xl bg-tile p-3">
          <p className="text-sm font-medium">{t("Choose a new day and time", "አዲስ ቀንና ሰዓት ይምረጡ")}</p>
          <DatePicker
              value={day}
              min={today}
              max={addDaysISO(today, 30)}
              onChange={(v) => {
                setDay(v)
                setSlotAt("")
              }}
            />
          {day && loading && <p className="text-sm text-ink/60">{t("Checking free times...", "ክፍት ሰዓቶች እየተፈለጉ ነው...")}</p>}
          {day && !loading && slots.length === 0 && (
            <p className="text-sm text-ink/60">{t("No free times on this day. Try another day.", "በዚህ ቀን ክፍት ሰዓት የለም ሌላ ቀን ይሞክሩ")}</p>
          )}
          {day && !loading && slots.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {slots.map((at) => (
                <button
                  key={at}
                  type="button"
                  onClick={() => setSlotAt(at)}
                  aria-pressed={slotAt === at}
                  className={`rounded-xl border py-2 text-sm font-medium transition-colors ${
                    slotAt === at ? "border-primary bg-primary text-white" : "border-border bg-surface hover:border-primary"
                  }`}
                >
                  {formatTime(at, lang)}
                </button>
              ))}
            </div>
          )}
          <p className="text-xs text-ink/50">{t("The doctor will confirm the new time again.", "ሐኪሙ አዲሱን ሰዓት እንደገና ያረጋግጣል")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !slotAt} onClick={saveNewTime} className={`${small} flex items-center gap-2 bg-primary text-white hover:bg-primary-dark disabled:opacity-60`}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("Save new time", "አዲሱን ሰዓት አስቀምጥ")}
            </button>
            <button type="button" onClick={close} className={`${small} border border-border hover:bg-surface`}>
              {t("Close", "ዝጋ")}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
