const MONTHS_AM = ["መስከረም", "ጥቅምት", "ህዳር", "ታህሳስ", "ጥር", "የካቲት", "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜን"]

const EPOCH = 1723856

export interface CalendarDate {
  year: number
  month: number
  day: number
}

function gregorianToJdn(y: number, m: number, d: number) {
  const a = Math.floor((14 - m) / 12)
  const yy = y + 4800 - a
  const mm = m + 12 * a - 3
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045
}

function jdnToGregorian(jdn: number): CalendarDate {
  const a = jdn + 32044
  const b = Math.floor((4 * a + 3) / 146097)
  const c = a - Math.floor((146097 * b) / 4)
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor((1461 * d) / 4)
  const m = Math.floor((5 * e + 2) / 153)
  return {
    day: e - Math.floor((153 * m + 2) / 5) + 1,
    month: m + 3 - 12 * Math.floor(m / 10),
    year: 100 * b + d - 4800 + Math.floor(m / 10),
  }
}

export function gregorianToEthiopian(y: number, m: number, d: number): CalendarDate {
  const offset = gregorianToJdn(y, m, d) - EPOCH
  const r = offset % 1461
  const n = (r % 365) + 365 * Math.floor(r / 1460)
  return {
    year: 4 * Math.floor(offset / 1461) + Math.floor(r / 365) - Math.floor(r / 1460),
    month: Math.floor(n / 30) + 1,
    day: (n % 30) + 1,
  }
}

export function ethiopianToGregorian(y: number, m: number, d: number): CalendarDate {
  const jdn = EPOCH + 1461 * Math.floor(y / 4) + 365 * (y % 4) + 30 * (m - 1) + (d - 1)
  return jdnToGregorian(jdn)
}

export function ethiopianDaysInMonth(year: number, month: number): number {
  if (month < 13) return 30
  return year % 4 === 3 ? 6 : 5
}

export function ethiopianMonthName(month: number): string {
  return MONTHS_AM[month - 1] ?? ""
}