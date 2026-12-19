import type { Lang } from "@/lib/useLang"

export function doctorLabel(name: string | null | undefined, lang: Lang) {
  const value = name ?? ""
  if (lang !== "am") return value
  return value.replace(/^dr\.?\s+/i, "ዶ/ር ")
}