export function normalizeEthiopianPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "")
  if (digits.startsWith("251")) digits = digits.slice(3)
  digits = digits.replace(/^0+/, "")
  if (!/^[79]\d{8}$/.test(digits)) return null
  return `+251${digits}`
}