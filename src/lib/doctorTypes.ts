import {
  Baby,
  Bone,
  Brain,
  Ear,
  Eye,
  Flower2,
  Hand,
  HeartPulse,
  Pill,
  Scissors,
  ShieldCheck,
  Smile,
  Stethoscope,
  type LucideIcon,
} from "lucide-react"

export interface DoctorType {
  id: string
  icon: LucideIcon
  en: string
  am: string
  hintEn: string
  hintAm: string
  match: (specialty: string) => boolean
}

function has(pattern: RegExp) {
  return (name: string) => pattern.test(name)
}

export const doctorTypes: DoctorType[] = [
  {
    id: "general",
    icon: Stethoscope,
    en: "General doctor / Not sure",
    am: "አጠቃላይ ሐኪም / እርግጠኛ አይደለሁም",
    hintEn: "Fever, cough, tiredness, any problem",
    hintAm: "ትኩሳት / ሳል / ድካም / ማንኛውም ችግር",
    match: has(/general medicine|internal medicine|family medicine|general practi/i),
  },
  {
    id: "heart",
    icon: HeartPulse,
    en: "Heart and chest",
    am: "ልብና ደረት",
    hintEn: "Chest pain, blood pressure",
    hintAm: "ደረት ሕመም / የደም ግፊት",
    match: has(/cardio|heart/i),
  },
  {
    id: "children",
    icon: Baby,
    en: "Children and babies",
    am: "ሕፃናትና ልጆች",
    hintEn: "A child or baby is sick",
    hintAm: "ልጅ ወይም ሕፃን ሲታመም",
    match: has(/pediatric|paediatric|neonat|child/i),
  },
  {
    id: "women",
    icon: Flower2,
    en: "Women and pregnancy",
    am: "ሴቶችና እርግዝና",
    hintEn: "Pregnancy, women's health",
    hintAm: "እርግዝና / የሴቶች ጤና",
    match: has(/gyn|obstet|women|maternal|midwi/i),
  },
  {
    id: "skin",
    icon: Hand,
    en: "Skin",
    am: "ቆዳ",
    hintEn: "Rash, itching, wounds",
    hintAm: "ሽፍታ / ማሳከክ / ቁስል",
    match: has(/dermat|skin/i),
  },
  {
    id: "brain",
    icon: Brain,
    en: "Head and nerves",
    am: "ጭንቅላትና ነርቭ",
    hintEn: "Headache, dizziness, weakness",
    hintAm: "ራስ ምታት / ማዞር / መዛል",
    match: has(/neuro/i),
  },
  {
    id: "ent",
    icon: Ear,
    en: "Ear, nose and throat",
    am: "ጆሮ\u1363 አፍንጫና ጉሮሮ",
    hintEn: "Earache, sore throat, blocked nose",
    hintAm: "የጆሮ ሕመም / የጉሮሮ ሕመም / የአፍንጫ መታፈን",
    match: (name) => /\bENT\b/.test(name) || /otolaryng|ear,? nose|throat/i.test(name),
  },
  {
    id: "mind",
    icon: Smile,
    en: "Mind and mood",
    am: "አእምሮና ስሜት",
    hintEn: "Stress, sadness, sleep problems",
    hintAm: "ጭንቀት / ሐዘን / የእንቅልፍ ችግር",
    match: has(/psychiatr|psycholog|mental/i),
  },
  {
    id: "stomach",
    icon: Pill,
    en: "Stomach and digestion",
    am: "ሆድና የምግብ መፍጨት",
    hintEn: "Stomach pain, vomiting",
    hintAm: "የሆድ ሕመም / ማስታወክ",
    match: has(/gastro|hepat|digest|liver/i),
  },
  {
    id: "bones",
    icon: Bone,
    en: "Bones and joints",
    am: "አጥንትና መገጣጠሚያ",
    hintEn: "Back, knee or joint pain",
    hintAm: "የጀርባ / የጉልበት / የመገጣጠሚያ ሕመም",
    match: has(/orthop|bone|spine|rheumat/i),
  },
  {
    id: "eyes",
    icon: Eye,
    en: "Eyes",
    am: "ዓይን",
    hintEn: "Eye pain or vision problems",
    hintAm: "የዓይን ሕመም ወይም የማየት ችግር",
    match: has(/ophthal|eye/i),
  },
  {
    id: "cancer",
    icon: ShieldCheck,
    en: "Cancer",
    am: "ካንሰር",
    hintEn: "Cancer tests and care",
    hintAm: "የካንሰር ምርመራና ሕክምና",
    match: has(/oncolog|cancer/i),
  },
  {
    id: "surgery",
    icon: Scissors,
    en: "Surgery",
    am: "ቀዶ ጥገና",
    hintEn: "An operation or a surgeon",
    hintAm: "ቀዶ ጥገና ወይም የቀዶ ጥገና ሐኪም",
    match: has(/surgery|surgical/i),
  },
]

const PRIORITY = [
  "children",
  "women",
  "heart",
  "brain",
  "ent",
  "skin",
  "mind",
  "stomach",
  "cancer",
  "bones",
  "eyes",
  "surgery",
  "general",
]

export function categoryForSpecialty(name: string): DoctorType | null {
  for (const id of PRIORITY) {
    const type = doctorTypes.find((t) => t.id === id)
    if (type && type.match(name)) return type
  }
  return null
}

export function namesForType(id: string, specialties: string[]): string[] {
  const type = doctorTypes.find((t) => t.id === id)
  if (!type) return []
  return specialties.filter((name) => type.match(name))
}