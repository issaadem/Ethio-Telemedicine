import type { Lang } from "@/lib/useLang"
import { categoryForSpecialty } from "@/lib/doctorTypes"

const AMHARIC: Record<string, string> = {
  Cardiology: "የልብ ህክምና",
  Neurology: "የነርቭ ህክምና",
  Pediatrics: "የሕፃናት ህክምና",
  "General Medicine": "አጠቃላይ ህክምና",
  "Internal Medicine": "የውስጥ ደዌ ህክምና",
  Dermatology: "የቆዳ ህክምና",
  Psychiatry: "የአእምሮ ህክምና",
  "Gynecology & Obstetrics": "የማህፀንና ጽንስ ህክምና",
  "Interventional Cardiology": "የልብ ቱቦ ህክምና",
  "Cardiothoracic Surgery": "የልብና የደረት ቀዶ ጥገና",
  Neurosurgery: "የነርቭ ቀዶ ጥገና",
  Oncology: "የካንሰር ህክምና",
  "General Surgery": "አጠቃላይ ቀዶ ጥገና",
  "Pediatric Surgery": "የሕፃናት ቀዶ ጥገና",
  "Pediatric Cardiology": "የሕፃናት የልብ ህክምና",
  "Neonatal Intensive Care": "የአራስ ሕፃናት ልዩ ክትትል",
  ENT: "የጆሮ\u1363 የአፍንጫና የጉሮሮ ህክምና",
  "ENT (Ear, Nose & Throat)": "የጆሮ\u1363 የአፍንጫና የጉሮሮ ህክምና",
}

export function specialtyLabel(name: string, lang: Lang) {
  if (lang !== "am") return name
  const known = AMHARIC[name]
  if (known) return known
  const category = categoryForSpecialty(name)
  if (!category) return name
  return category.id === "general" ? "አጠቃላይ ህክምና" : category.am
}