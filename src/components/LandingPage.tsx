"use client"
import { useLang } from "@/lib/useLang"
import { useEffect, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { supabase } from "@/lib/supabase"
import { Heart, Baby, Brain, Stethoscope, Pill, ShieldCheck, Bot } from "lucide-react"

const specialties = [
  { icon: Heart, label: "Cardiology" },
  { icon: Brain, label: "Neurology" },
  { icon: Baby, label: "Pediatrics" },
  { icon: Stethoscope, label: "General Medicine" },
  { icon: Pill, label: "Dermatology", featured: true },
  { icon: ShieldCheck, label: "Psychiatry" },
]

const caseStudies = [
  {
    name: "Meseret, Debre Berhan",
    quote: "I used to spend a whole day traveling just to see a cardiologist. Now I check in from home every quarter and only travel in when I actually need to.",
  },
  {
    name: "Yonas, Addis Ababa",
    quote: "The Amharic symptom checker helped me figure out I needed a dermatologist, not an emergency room, at eleven at night.",
  },
]

const AM: Record<string, string> = {
  "Cardiology": "የልብ ሕክምና",
  "Neurology": "የነርቭ ሕክምና",
  "Pediatrics": "የሕፃናት ሕክምና",
  "General Medicine": "ጠቅላላ ሕክምና",
  "Dermatology": "የቆዳ ሕክምና",
  "Psychiatry": "የአእምሮ ሕክምና",
  "Doctors": "ሐኪሞች",
  "Book an appointment": "ቀጠሮ ይያዙ",
  "Book Appointment": "ቀጠሮ ይያዙ",
  "Choose day and time": "ቀንና ሰዓት ይምረጡ",
  "My Records": "የሕክምና መዝገቤ",
  "History & prescriptions": "ታሪክና የመድኃኒት ማዘዣ",
  "Meseret, Debre Berhan": "መሠረት ደብረ ብርሃን",
  "Yonas, Addis Ababa": "ዮናስ አዲስ አበባ",
  "I used to spend a whole day traveling just to see a cardiologist. Now I check in from home every quarter and only travel in when I actually need to.": "የልብ ሐኪም ለማየት ብቻ ሙሉ ቀን እጓዝ ነበር አሁን በየሦስት ወሩ ከቤቴ እከታተላለሁ የምጓዘው በእውነት ሲያስፈልግ ብቻ ነው",
  "The Amharic symptom checker helped me figure out I needed a dermatologist, not an emergency room, at eleven at night.": "ከምሽቱ አምስት ሰዓት ላይ የአማርኛው ምልክት መፈተሻ ድንገተኛ ክፍል ሳይሆን የቆዳ ሐኪም እንደሚያስፈልገኝ እንድረዳ ረዳኝ"
}

export default function LandingPage() {
  const { t } = useLang()
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null)

  useEffect(() => {
    async function checkAuth() {
      const { data: { user } } = await supabase.auth.getUser()
      setLoggedIn(!!user)
    }
    checkAuth()
  }, [])

  return (
    <div>
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-12 md:pb-24 text-center">
        <div className="hero-enter">
          <p className="text-accent font-semibold mb-3">{t("Remove Doubts", "ጥርጣሬዎን ያስወግዱ")}</p>
          <h1 className="text-3xl sm:text-4xl md:text-6xl font-bold leading-tight mb-4 md:mb-6">{t("Free Video Consultation", "ነፃ የቪዲዮ ምክክር")}<br />{t("with Ethio Hospital", "ከኢትዮ ሆስፒታል ጋር")}</h1>
          <p className="text-sm md:text-base text-ink/60 max-w-xl mx-auto mb-6 md:mb-10">{t("24/7 video consultations with real Ethio Hospital specialists. AI-guided symptom support in Amharic or English, right from home.", "ከኢትዮ ሆስፒታል ስፔሻሊስቶች ጋር በማንኛውም ሰዓት የቪዲዮ ምክክር በሰው ሠራሽ አስተውሎት የታገዘ የምልክት ድጋፍ በአማርኛ ወይም በእንግሊዝኛ ከቤትዎ")}</p>

          {loggedIn === false && (
            <div className="flex flex-wrap gap-3 md:gap-4 justify-center mb-8 md:mb-14">
              <Link href="/signup" className="btn-animated bg-primary hover:bg-primary-dark text-white px-6 md:px-8 py-3 md:py-3.5 rounded-full font-medium">{t("Get Started", "ይጀምሩ")}</Link>
              <Link href="/login" className="btn-animated border border-border bg-surface px-6 md:px-8 py-3 md:py-3.5 rounded-full font-medium hover:border-primary">{t("Log In", "ይግቡ")}</Link>
            </div>
          )}
          {loggedIn === true && (
            <div className="flex flex-wrap gap-3 md:gap-4 justify-center mb-8 md:mb-14">
              <Link href="/book" className="btn-animated bg-primary hover:bg-primary-dark text-white px-6 md:px-8 py-3 md:py-3.5 rounded-full font-medium">{t("Book an Appointment", "ቀጠሮ ይያዙ")}</Link>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("open-assistant"))}
                className="btn-animated inline-flex items-center gap-2 border border-border bg-surface px-6 md:px-8 py-3 md:py-3.5 rounded-full font-medium hover:border-primary"
              >
                <Bot className="w-4 h-4 text-primary" />
                {t("Booking Assistant", "የቀጠሮ ረዳት")}
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap justify-center gap-3 mb-10 md:mb-16">
            {[
              { label: "Doctors", desc: "Book an appointment", href: "/doctors" },
              { label: "Book Appointment", desc: "Choose day and time", href: "/book", featured: true },
              { label: "My Records", desc: "History & prescriptions", href: "/records" },
            ].map((item) => (
              <Link
                key={t(item.label, AM[item.label])}
                href={item.href}
                className={`btn-animated text-left px-4 py-3 sm:px-6 sm:py-4 rounded-2xl w-full sm:w-48 ${
                  item.featured ? "bg-peach" : "bg-tile"
                }`}
              >
                <p className="font-semibold text-sm">{t(item.label, AM[item.label])}</p>
                <p className="text-xs text-ink/50">{t(item.desc, AM[item.desc])}</p>
              </Link>
            ))}
          </div>
        </div>

        <div className="relative max-w-3xl mx-auto">
          <div className="card p-6 relative">
            <div className="flex items-center gap-3 mb-4">
              <span className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-primary-dark" />
              <div className="text-left">
                <p className="font-semibold text-sm">{t("Dr. Hanna Girma", "ዶ/ር ሃና ግርማ")}</p>
                <p className="text-xs text-ink/50">{t("Neurology &middot; Ethio Hospital", "የነርቭ ሕክምና  ኢትዮ ሆስፒታል")}</p>
              </div>
              <span className="ml-auto flex items-center gap-1.5 text-xs text-primary font-medium">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
                </span>{t("Live", "ቀጥታ")}</span>
            </div>
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-tile md:aspect-[2/1]">
              <Image
                src="/images/doctor-call.jpg"
                alt={t("A doctor talking to a patient on a video call", "ሐኪም ከታካሚ ጋር በቪዲዮ ሲነጋገር")}
                fill
                priority
                sizes="(min-width: 768px) 720px, 100vw"
                className="object-cover"
              />
              <div className="absolute right-3 top-3 h-20 w-20 overflow-hidden rounded-xl border-2 border-white shadow-lg sm:h-24 sm:w-24 md:h-32 md:w-32">
                <Image
                  src="/images/patient-call.jpg"
                  alt={t("A patient on the video call", "በቪዲዮ ጥሪው ላይ ያለ ታካሚ")}
                  fill
                  sizes="128px"
                  className="object-cover"
                />
              </div>
            </div>
          </div>

          <div className="hidden md:block absolute -left-10 top-8 card p-4 w-48">
            <div className="flex items-center gap-2 mb-1">
              <Bot className="w-4 h-4 text-accent" />
              <p className="font-semibold text-sm">{t("Booking Assistant", "የቀጠሮ ረዳት")}</p>
            </div>
            <p className="text-xs text-ink/50">{t("Voice-guided in Amharic", "በአማርኛ በድምፅ የሚመራ")}</p>
          </div>

          <div className="hidden md:block absolute -right-8 bottom-10 card p-4 w-48">
            <p className="font-semibold text-sm">{t("24/7 Service", "የ24 ሰዓት አገልግሎት")}</p>
            <p className="text-xs text-ink/50">{t("Book any time, day or night", "ቀንም ሌሊትም ቀጠሮ ይያዙ")}</p>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-20 text-center">
        <h2 className="text-2xl md:text-3xl font-bold mb-2 md:mb-3">{t("Consult Ethio Specialists Online", "የኢትዮ ስፔሻሊስቶችን በኦንላይን ያማክሩ")}</h2>
        <p className="text-sm md:text-base text-ink/60 mb-8 md:mb-12">{t("Private video consultations with verified Ethio Hospital doctors", "ከተረጋገጡ የኢትዮ ሆስፒታል ሐኪሞች ጋር ግላዊ የቪዲዮ ምክክር")}</p>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap justify-center gap-3 sm:gap-4 mb-8 md:mb-10">
          {specialties.map((s) => (
            <div
              key={t(s.label, AM[s.label])}
              className={`card p-4 sm:p-6 w-full sm:w-40 flex flex-col items-center gap-2 sm:gap-3 ${s.featured ? "border-accent" : ""}`}
            >
              <span className="w-12 h-12 rounded-full bg-tile flex items-center justify-center">
                <s.icon className="w-6 h-6 text-primary" />
              </span>
              <p className="font-semibold text-sm text-center">{t(s.label, AM[s.label])}</p>
              {s.featured && (
                <Link href="/doctors" className="text-xs bg-peach text-accent-dark px-3 py-1 rounded-full font-medium">{t("Consult Now", "አሁን ያማክሩ")}</Link>
              )}
            </div>
          ))}
        </div>
        <Link href="/doctors" className="btn-animated inline-block bg-primary hover:bg-primary-dark text-white px-6 md:px-8 py-3 md:py-3.5 rounded-full font-medium">{t("See All Specialties", "ሁሉንም ስፔሻሊቲዎች ይመልከቱ")}</Link>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-20 grid md:grid-cols-2 gap-6 md:gap-12 items-center">
        <div className="card h-40 md:h-72 flex items-center justify-center">
          <Stethoscope className="w-16 h-16 text-primary/25" />
        </div>
        <div>
          <h2 className="text-2xl md:text-3xl font-bold mb-3 md:mb-4">{t("Book Your Nearest Specialty", "የሚፈልጉትን ስፔሻሊቲ ይያዙ")}</h2>
          <p className="text-ink/60 mb-8">{t("Pick a specialty and a time slot, then meet your Ethio Hospital doctor by video. Simple, guided booking from start to finish.", "ስፔሻሊቲና ሰዓት ይምረጡ ከዚያም የኢትዮ ሆስፒታል ሐኪምዎን በቪዲዮ ያግኙ ከመጀመሪያ እስከ መጨረሻ ቀላል ነው")}</p>
          <Link href="/book" className="btn-animated inline-block bg-primary hover:bg-primary-dark text-white px-6 md:px-8 py-3 md:py-3.5 rounded-full font-medium">{t("Book Now", "አሁን ይያዙ")}</Link>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-20 grid md:grid-cols-2 gap-6 md:gap-12 items-center">
        <div className="order-2 md:order-1">
          <h2 className="text-2xl md:text-3xl font-bold mb-3 md:mb-4">{t("Voice-Guided Booking Assistant", "በድምፅ የሚመራ የቀጠሮ ረዳት")}</h2>
          <p className="text-ink/60 mb-8">{t("Describe how you feel in Amharic or English, by text or by voice, and our booking assistant guides you straight to the right doctor and time.", "የሚሰማዎትን በአማርኛ ወይም በእንግሊዝኛ በጽሑፍ ወይም በድምፅ ይግለጹ፤ የቀጠሮ ረዳታችን ወደ ትክክለኛው ሐኪምና ሰዓት ይመራዎታል።")}</p>
          <Link href={loggedIn ? "/book" : "/signup"} className="btn-animated inline-block bg-primary hover:bg-primary-dark text-white px-6 md:px-8 py-3 md:py-3.5 rounded-full font-medium">{t("Get Started", "ይጀምሩ")}</Link>
        </div>
        <div className="order-1 md:order-2 card h-40 md:h-72 flex items-center justify-center">
          <Bot className="w-16 h-16 text-primary/25" />
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12">
        <div className="bg-peach rounded-3xl p-6 md:p-14 flex flex-col md:flex-row items-center justify-between gap-8">
          <div>
            <span className="inline-block bg-surface text-sm font-medium px-4 py-1.5 rounded-full mb-4">{t("Ethio Care Plus", "ኢትዮ ኬር ፕላስ")}</span>
            <h2 className="text-2xl md:text-3xl font-bold max-w-md">{t("Priority Booking for Frequent Patients", "ለተደጋጋሚ ታካሚዎች ቅድሚያ ቀጠሮ")}</h2>
          </div>
          <Link href="/signup" className="btn-animated bg-primary hover:bg-primary-dark text-white px-6 md:px-8 py-3 md:py-3.5 rounded-full font-medium whitespace-nowrap">{t("Learn More", "የበለጠ ይወቁ")}</Link>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-20">
        <h2 className="text-2xl md:text-3xl font-bold text-center mb-2 md:mb-3">{t("How Patients Might Use Ethio Telemedicine", "ታካሚዎች ኢትዮ ቴሌሜዲሲንን እንዴት ሊጠቀሙበት ይችላሉ")}</h2>
        <p className="text-ink/60 text-center mb-12 text-sm">{t("Illustrative scenarios, not real patient testimonials.", "እነዚህ ምሳሌዎች ናቸው የእውነተኛ ታካሚዎች ምስክርነት አይደሉም")}</p>
        <div className="grid md:grid-cols-2 gap-6">
          {caseStudies.map((c) => (
            <div key={t(c.name, AM[c.name])} className="card p-5 md:p-8">
              <p className="text-ink/80 italic mb-6">&ldquo;{t(c.quote, AM[c.quote])}&rdquo;</p>
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent" />
                <p className="font-semibold text-sm">{t(c.name, AM[c.name])}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}