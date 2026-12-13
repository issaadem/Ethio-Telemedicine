export interface StoredDraft {
  doctorId: string
  doctorName: string
  specialty: string
  slotAt: string
  reason: string
}

const KEY = "bookingDraft"
const EVENT = "booking-draft-change"

export function subscribeDraft(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(EVENT, onChange)
  }
}

export function getDraftSnapshot(): string | null {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function getServerDraftSnapshot(): string | null {
  return null
}

export function saveDraft(draft: StoredDraft) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft))
  } catch {
    return
  }
  window.dispatchEvent(new Event(EVENT))
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    return
  }
  window.dispatchEvent(new Event(EVENT))
}

export function parseDraft(raw: string | null): StoredDraft | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw)
    if (
      typeof value?.doctorId === "string" &&
      typeof value?.doctorName === "string" &&
      typeof value?.specialty === "string" &&
      typeof value?.slotAt === "string" &&
      typeof value?.reason === "string"
    ) {
      return {
        doctorId: value.doctorId,
        doctorName: value.doctorName,
        specialty: value.specialty,
        slotAt: value.slotAt,
        reason: value.reason,
      }
    }
  } catch {
    return null
  }
  return null
}