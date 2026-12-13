interface HasDate {
  scheduled_at: string
}

export function sortUpcomingFirst<T extends HasDate>(items: T[]): T[] {
  const now = Date.now()
  const time = (i: T) => new Date(i.scheduled_at).getTime()
  const upcoming = items.filter((i) => time(i) >= now).sort((a, b) => time(a) - time(b))
  const past = items.filter((i) => time(i) < now).sort((a, b) => time(b) - time(a))
  return [...upcoming, ...past]
}

export function formatWhen(iso: string, locale?: string) {
  return new Date(iso).toLocaleString(locale ?? [], { dateStyle: "medium", timeStyle: "short" })
}