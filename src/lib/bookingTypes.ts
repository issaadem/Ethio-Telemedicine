export const CONSULTATION_FEE = 500

export interface DoctorCard {
  id: string
  name: string
  specialty: string
  bio: string | null
}

export interface SlotOption {
  at: string
}

export interface SlotsResult {
  doctorId: string
  date: string
  options: SlotOption[]
}

export interface BookingDraft {
  doctorId: string
  doctorName: string
  specialty: string
  slotAt: string
  reason: string
  fee: number
}