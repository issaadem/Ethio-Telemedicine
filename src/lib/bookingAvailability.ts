import { authFetch } from "@/lib/authFetch"

export const UNAVAILABLE_EN =
  "The doctor is not available on this day or time. Please choose another date, time, or doctor."
export const UNAVAILABLE_AM =
  "ዶክተሩ በዚህ ቀን ወይም ሰዓት አይገኝም\u1362 እባክዎ ሌላ ቀን\u1363 ሰዓት ወይም ሌላ ሐኪም ይምረጡ\u1362"

export async function fetchAvailableDays(doctorId: string): Promise<string[] | null> {
  try {
    const res = await authFetch("/api/booking-tools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tool: "get_available_days", args: { doctor_id: doctorId } }),
    })
    if (!res.ok) return null
    const data = (await res.json().catch(() => null)) as { days?: unknown } | null
    if (!Array.isArray(data?.days)) return null
    return data.days.filter((d): d is string => typeof d === "string")
  } catch {
    return null
  }
}
