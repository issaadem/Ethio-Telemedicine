const PATTERNS: RegExp[] = [
  /chest pain|pain in (my )?chest|heart attack/i,
  /can'?t breathe|cannot breathe|hard to breathe|difficulty breathing|trouble breathing|short(ness)? of breath/i,
  /unconscious|passed out|fainted|not responding|not breathing/i,
  /severe bleeding|bleeding (heavily|a lot)|won'?t stop bleeding|losing a lot of blood/i,
  /seizure|convulsion|stroke|slurred speech/i,
  /suicid|kill myself|end my life|want to die/i,
  /overdose|swallowed poison|drank poison/i,
  /ደረት[^\n]{0,20}(ህመም|ሕመም|ያመኛል|ይወጋኛል|ይጨምቀኛል)/,
  /(ትንፋሽ|መተንፈስ)[^\n]{0,20}(አጠረኝ|አጥሮኛል|አልቻልኩም|ያቅተኛል|ተቸግሬያለሁ|ተቸግሯል)/,
  /(ራሱን|ራሷን|ራሴን)\s*(ስቷል|ስታለች|ስቻለሁ|ስቶ|ስቼ)/,
  /ደም[^\n]{0,20}(አይቆምም|እየፈሰሰ|በብዛት)/,
  /የሚጥል/,
  /ራሴን\s*(ማጥፋት|ልገድል|መግደል)|መሞት\s*እፈልጋለሁ/,
  /መርዝ[^\n]{0,15}(ጠጣ|ጠጥ|በላ|በልቶ)/,
]

export function looksLikeEmergency(text: string): boolean {
  return PATTERNS.some((pattern) => pattern.test(text))
}

export const EMERGENCY_REPLY =
  "ይህ አስቸኳይ ሊሆን ይችላል ቀጠሮ ከመያዝ በፊት እባክዎ አሁኑኑ ወደ ቅርብ ሆስፒታል የድንገተኛ ህክምና ክፍል ይሂዱ ብቻዎን መሆን የለብዎትም ከአጠገብዎ ያለ ሰው እንዲረዳዎት ይንገሩ\n\nThis may be an emergency. Please go to the nearest hospital emergency department right now, before booking an appointment. You do not have to handle this alone: ask someone near you to help."