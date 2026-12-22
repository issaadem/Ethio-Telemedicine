"use client"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import {
  ArrowRight,
  Baby,
  Bot,
  Brain,
  CalendarCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Mic,
  Pill,
  ShieldCheck,
  Star,
  Stethoscope,
  Video,
  Volume2,
  X,
} from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useLang } from "@/lib/useLang"
import Reveal from "@/components/Reveal"

interface SpecialtyCard {
  id: string
  icon: typeof Heart
  tagEn: string
  tagAm: string
  en: string
  am: string
  shortEn: string
  shortAm: string
  descEn: string
  descAm: string
  symptomsEn: string[]
  symptomsAm: string[]
  fee: number
}

const specialtyCards: SpecialtyCard[] = [
  {
    id: "dermatology",
    icon: Pill,
    tagEn: "Skin & Allergy",
    tagAm: "ቆዳ እና አለርጂ",
    en: "Dermatology",
    am: "የቆዳ ሕክምና",
    shortEn: "Rashes, acne & skin allergies.",
    shortAm: "ሽፍታ፣ ብጉር እና የቆዳ አለርጂ።",
    descEn: "Show rashes, itching, acne, or allergic reactions directly over HD video and receive a tailored treatment plan.",
    descAm: "የቆዳ ሽፍታ፣ ማሳከክ፣ ብጉር ወይም አለርጂን በቪዲዮ በማሳየት ተገቢውን የሕክምና ምክር እና ማዘዣ ያግኙ።",
    symptomsEn: ["Skin rash or itching", "Acne & eczema", "Allergic reactions"],
    symptomsAm: ["የቆዳ ሽፍታና ማሳከክ", "ብጉርና ችፌ", "አለርጂ"],
    fee: 500,
  },
  {
    id: "cardiology",
    icon: Heart,
    tagEn: "Heart & Pressure",
    tagAm: "ልብ እና ደም ግፊት",
    en: "Cardiology",
    am: "የልብ ሕክምና",
    shortEn: "Blood pressure & heart check-ins.",
    shortAm: "የደም ግፊት እና የልብ ክትትል።",
    descEn: "Ongoing care for blood pressure, palpitations, and cardiac follow-ups without traveling across the city.",
    descAm: "ለደም ግፊት፣ ለልብ ምት መፍጠን እና ለተከታታይ የልብ ጤና ክትትል ሳይጓዙ ከቤትዎ ያማክሩ።",
    symptomsEn: ["High blood pressure", "Heart palpitations", "Cardiac follow-up"],
    symptomsAm: ["ከፍተኛ የደም ግፊት", "የልብ ምት መፍጠን", "የልብ ክትትል"],
    fee: 500,
  },
  {
    id: "neurology",
    icon: Brain,
    tagEn: "Brain & Nerves",
    tagAm: "ነርቭ እና ራስ ምታት",
    en: "Neurology",
    am: "የነርቭ ሕክምና",
    shortEn: "Migraines, dizziness & nerve pain.",
    shortAm: "ማይግሬን፣ ማዞር እና የነርቭ ህመም።",
    descEn: "Talk with a neurology specialist about recurring headaches, migraines, dizziness, or numbness.",
    descAm: "ተደጋጋሚ ራስ ምታት፣ ማይግሬን፣ ማዞር ወይም የእጅና እግር መደንዘዝ ካለብዎ ከነርቭ ሐኪም ጋር ይመካከሩ።",
    symptomsEn: ["Severe migraines", "Dizziness & balance", "Numbness or tingling"],
    symptomsAm: ["ከባድ ራስ ምታት", "ማዞር", "የነርቭ መደንዘዝ"],
    fee: 500,
  },
  {
    id: "pediatrics",
    icon: Baby,
    tagEn: "Child Care",
    tagAm: "የሕፃናት ጤና",
    en: "Pediatrics",
    am: "የሕፃናት ሕክምና",
    shortEn: "Fevers, coughs & child growth.",
    shortAm: "የልጅ ትኩሳት፣ ሳል እና እድገት።",
    descEn: "Fast, reassuring pediatric advice for fevers, coughs, nutrition, and childhood recovery.",
    descAm: "ለልጆች ትኩሳት፣ ሳል፣ አመጋገብ እና የጤና ክትትል ፈጣን የሕፃናት ሐኪም ምክክር።",
    symptomsEn: ["Child fever or cough", "Appetite & nutrition", "Childhood rashes"],
    symptomsAm: ["የልጅ ትኩሳትና ሳል", "የምግብ ፍላጎት", "የቆዳ ሽፍታ"],
    fee: 500,
  },
  {
    id: "general",
    icon: Stethoscope,
    tagEn: "Everyday Health",
    tagAm: "ጠቅላላ ጤና",
    en: "General Medicine",
    am: "ጠቅላላ ሕክምና",
    shortEn: "Fevers, fatigue & first-step care.",
    shortAm: "ትኩሳት፣ ድካም እና የመጀመሪያ ምክር።",
    descEn: "Not sure which specialist you need? Start with General Medicine for everyday illnesses and clear guidance.",
    descAm: "የትኛው ሐኪም እንደሚያስፈልግዎ እርግጠኛ ካልሆኑ ለዕለት ተዕለት ሕመሞች በጠቅላላ ሕክምና ይጀምሩ።",
    symptomsEn: ["Fever & body aches", "Stomach discomfort", "General check-up"],
    symptomsAm: ["ትኩሳትና ህመም", "የሆድ ህመም", "አጠቃላይ ምርመራ"],
    fee: 500,
  },
  {
    id: "psychiatry",
    icon: ShieldCheck,
    tagEn: "Sleep & Mind",
    tagAm: "አእምሮ እና እንቅልፍ",
    en: "Psychiatry",
    am: "የአእምሮ ሕክምና",
    shortEn: "Stress, anxiety & sleep support.",
    shortAm: "ጭንቀት፣ እንቅልፍ እና ስሜት ድጋፍ።",
    descEn: "Private, compassionate video consultations for stress, anxiety, sleep recovery, and emotional wellbeing.",
    descAm: "ለጭንቀት፣ ለእንቅልፍ እጦት እና ለአእምሮ ጤና ሚስጥራዊ የቪዲዮ ምክክር ከቤትዎ።",
    symptomsEn: ["Stress & anxiety", "Sleep difficulties", "Mood recovery"],
    symptomsAm: ["ጭንቀት", "የእንቅልፍ ችግር", "የስሜት ድጋፍ"],
    fee: 500,
  },
]

const stories = [
  {
    initials: "ME",
    nameEn: "Meseret",
    cityEn: "Debre Berhan",
    nameAm: "መሠረት",
    cityAm: "ደብረ ብርሃን",
    quoteEn:
      "I used to spend a whole day traveling just to see a cardiologist. Now I check in from home every quarter and only travel in when I truly need to.",
    quoteAm:
      "የልብ ሐኪም ለማየት ብቻ ሙሉ ቀን እጓዝ ነበር። አሁን በየሦስት ወሩ ከቤቴ እከታተላለሁ፤ የምጓዘው በእውነት ሲያስፈልግ ብቻ ነው።",
  },
  {
    initials: "YO",
    nameEn: "Yonas",
    cityEn: "Addis Ababa",
    nameAm: "ዮናስ",
    cityAm: "አዲስ አበባ",
    quoteEn:
      "The Amharic voice assistant guided me straight to a dermatologist in two minutes instead of guessing which clinic to visit late at night.",
    quoteAm:
      "የአማርኛው የድምፅ ረዳት በምሽት የትኛው ክፍል መሄድ እንዳለብኝ ከመገመት ይልቅ በሁለት ደቂቃ ውስጥ የቆዳ ሐኪም እንዳገኝ ረዳኝ።",
  },
  {
    initials: "SA",
    nameEn: "Sara",
    cityEn: "Hawassa",
    nameAm: "ሳራ",
    cityAm: "ሀዋሳ",
    quoteEn:
      "Seeing open days on the Ethiopian calendar and receiving my digital prescription right after the video call made caring for my son so easy.",
    quoteAm:
      "ክፍት ቀናትን በኢትዮጵያ ካሌንደር ማየቴ እና ከቪዲዮ ጥሪው በኋላ ወዲያውኑ የመድኃኒት ማዘዣ ማግኘቴ ለልጄ እንክብካቤ በጣም ቀላል አደረገው።",
  },
]

const faqs = [
  {
    qEn: "How do I book an appointment in Amharic?",
    qAm: "በአማርኛ ቀጠሮ እንዴት መያዝ እችላለሁ?",
    aEn: "Switch the site language to አማርኛ anytime, or open the Booking Assistant after signing in. It speaks to you in Amharic, recommends the right specialist, and shows the Ethiopian calendar.",
    aAm: "ቋንቋውን ወደ አማርኛ ይቀይሩ ወይም ከገቡ በኋላ የቀጠሮ ረዳቱን ይክፈቱ። በአማርኛ ያነጋግርዎታል፣ ትክክለኛውን ሐኪም ይጠቁምዎታል እንዲሁም የኢትዮጵያን ካሌንደር ያሳይዎታል።",
  },
  {
    qEn: "How do video consultations work?",
    qAm: "የቪዲዮ ምክክር እንዴት ይሰራል?",
    aEn: "Once your doctor confirms your chosen time, a Join button appears on your My Appointments page. Tap it at your appointment time to connect directly from your phone or computer.",
    aAm: "ሐኪሙ የመረጡትን ሰዓት ሲያረጋግጥ በቀጠሮዎቼ ገጽ ላይ የቪዲዮ መቀላቀያ ቁልፍ ይመጣል። ሰዓቱ ሲደርስ በስልክዎ ወይም በኮምፒውተርዎ በቀጥታ ይገናኛሉ።",
  },
  {
    qEn: "Will I receive a prescription after the call?",
    qAm: "ከጥሪው በኋላ የመድኃኒት ማዘዣ አገኛለሁ?",
    aEn: "Yes. Any prescription your doctor writes after the consultation appears immediately under My Records with medication name, dosage, and instructions.",
    aAm: "አዎ። ሐኪሙ ከምክክሩ በኋላ የሚጽፈው የመድኃኒት ማዘዣ ወዲያውኑ በሕክምና መዝገቤ ገጽ ላይ ከመጠንና ከአጠቃቀም መመሪያ ጋር ይታያል።",
  },
  {
    qEn: "What if I have a medical emergency?",
    qAm: "ድንገተኛ የጤና እክል ቢያጋጥመኝስ?",
    aEn: "Telemedicine is for non-emergency consultations. If you experience chest pain, severe bleeding, or trouble breathing, go immediately to the nearest hospital emergency department.",
    aAm: "ቴሌሜዲሲን ለድንገተኛ ያልሆነ ምክክር ነው። ከባድ የደረት ህመም፣ ከፍተኛ ደም መፍሰስ ወይም የመተንፈስ ችግር ካለ ወዲያውኑ ወደ ቅርብ ሆስፒታል ድንገተኛ ክፍል ይሂዱ።",
  },
]

function startAutoScroll(el: HTMLElement, count: number, direction: 1 | -1, isPaused: () => boolean) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {}
  if (el.children.length / count < 2) return () => {}
  let raf = 0
  let last = performance.now()
  let pos = 0
  let started = false
  let visible = true
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
  })
  observer.observe(el)
  const SPEED = 38

  const tick = (now: number) => {
    const dt = Math.min(now - last, 64) / 1000
    last = now
    const first = el.children[0] as HTMLElement
    const next = el.children[count] as HTMLElement
    const loop = next.offsetLeft - first.offsetLeft
    if (loop > 0) {
      if (!started) {
        el.scrollLeft = loop
        pos = loop
        started = true
      }
      if (isPaused() || !visible || document.hidden) {
        if (el.scrollLeft < 1) el.scrollLeft += loop
        else if (el.scrollLeft >= loop * 2) el.scrollLeft -= loop
        pos = el.scrollLeft
      } else {
        pos += direction * SPEED * dt
        while (pos >= loop * 2) pos -= loop
        while (pos < 1) pos += loop
        el.scrollLeft = pos
      }
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return () => {
    cancelAnimationFrame(raf)
    observer.disconnect()
  }
}

export default function LandingPage() {
  const { lang, t } = useLang()
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null)
  const [modalSpec, setModalSpec] = useState<SpecialtyCard | null>(null)
  const [activeStep, setActiveStep] = useState<number>(0)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [playingSample, setPlayingSample] = useState(false)
  const carouselRef = useRef<HTMLDivElement>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const hoverRef = useRef(false)
  const holdUntilRef = useRef(0)

  function hold(ms: number) {
    holdUntilRef.current = performance.now() + ms
  }

  const storiesRef = useRef<HTMLDivElement>(null)
  const hoverStoriesRef = useRef(false)
  const holdStoriesRef = useRef(0)

  function holdStories(ms: number) {
    holdStoriesRef.current = performance.now() + ms
  }

  useEffect(() => {
    const el = storiesRef.current
    if (!el) return
    return startAutoScroll(el, stories.length, -1, () => hoverStoriesRef.current || performance.now() < holdStoriesRef.current)
  }, [])

  useEffect(() => {
    async function checkAuth() {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      setLoggedIn(!!user)
    }
    void checkAuth()

    return () => {
      const audio = audioRef.current
      if (audio) {
        audio.pause()
        audio.currentTime = 0
      }
    }
  }, [])

  useEffect(() => {
    if (!modalSpec) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalSpec(null)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [modalSpec])

  useEffect(() => {
    const el = carouselRef.current
    if (!el) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const sets = el.children.length / specialtyCards.length
    if (sets < 2) return
    let raf = 0
    let last = performance.now()
    let pos = el.scrollLeft
    let visible = true
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
    })
    observer.observe(el)
    const SPEED = 38

    const tick = (now: number) => {
      const dt = Math.min(now - last, 64) / 1000
      last = now
      const first = el.children[0] as HTMLElement
      const next = el.children[specialtyCards.length] as HTMLElement
      const loop = next.offsetLeft - first.offsetLeft
      if (loop > 0) {
        const paused = hoverRef.current || now < holdUntilRef.current || !visible || document.hidden
        if (paused) {
          if (el.scrollLeft < 1) el.scrollLeft += loop
          else if (el.scrollLeft >= loop * 2) el.scrollLeft -= loop
          pos = el.scrollLeft
        } else {
          pos += SPEED * dt
          while (pos >= loop * 2) pos -= loop
          el.scrollLeft = pos
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
  }, [])

  function scrollCarousel(dir: -1 | 1) {
    const el = carouselRef.current
    if (!el) return
    hold(1600)
    el.scrollBy({ left: dir * 320, behavior: "smooth" })
  }

  function scrollToSection(e: React.MouseEvent<HTMLAnchorElement>, id: string) {
    e.preventDefault()
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  function toggleSampleVoice() {
    const existing = audioRef.current
    if (playingSample && existing) {
      existing.pause()
      existing.currentTime = 0
      setPlayingSample(false)
      return
    }
    if (existing) {
      existing.pause()
      existing.currentTime = 0
    }
    const src = lang === "en" ? "/audio/greeting-en.mp3" : "/audio/greeting-am.mp3"
    const audio = new Audio(src)
    audio.onended = () => setPlayingSample(false)
    audio.onerror = () => setPlayingSample(false)
    audioRef.current = audio
    setPlayingSample(true)
    audio.play().catch(() => setPlayingSample(false))
  }

  const steps = [
    {
      num: "01",
      icon: Mic,
      titleEn: "Speak or Choose Your Need",
      titleAm: "ችግርዎን ይግለጹ ወይም ይምረጡ",
      descEn: "Speak naturally in Amharic or English—our voice assistant matches you to the right specialist.",
      descAm: "በአማርኛ ወይም በእንግሊዝኛ በተፈጥሮ ይናገሩ፤ የድምፅ ረዳታችን ወደ ትክክለኛው ሐኪም ይመራዎታል።",
      image: "/images/voice-assistant.jpg",
      badgeEn: "Voice & Text Triage",
      badgeAm: "በድምፅ እና በጽሑፍ",
    },
    {
      num: "02",
      icon: CalendarCheck,
      titleEn: "Pick Your Doctor & Time",
      titleAm: "ሐኪም እና ሰዓት ይምረጡ",
      descEn: "Browse open days on the Ethiopian or Gregorian calendar with local Ethiopian clock times.",
      descAm: "ክፍት ቀናትን በኢትዮጵያ ወይም በፈረንጆች ካሌንደር ከሀገር ውስጥ ሰዓት ጋር ይምረጡ።",
      image: "/images/specialty-booking.jpg",
      badgeEn: "Live 30-Day Calendar",
      badgeAm: "የ30 ቀን ካሌንደር",
    },
    {
      num: "03",
      icon: Video,
      titleEn: "Join Video Call & Get Rx",
      titleAm: "የቪዲዮ ምክክር እና ማዘዣ",
      descEn: "Meet your Ethio Hospital specialist on live video and receive your prescription in My Records.",
      descAm: "ከኢትዮ ሆስፒታል ሐኪም ጋር በቀጥታ ቪዲዮ ተገናኝተው የመድኃኒት ማዘዣዎን ወዲያውኑ ያግኙ።",
      image: "/images/doctor-call.jpg",
      badgeEn: "HD Video Consultation",
      badgeAm: "ቀጥታ የቪዲዮ ጥሪ",
    },
  ]

  const currentStep = steps[activeStep]

  return (
    <div>
      {/* 1. Full-Bleed Editorial Photo Hero */}
      <section className="max-w-6xl mx-auto px-3 sm:px-6 pt-3 pb-10 md:pb-16">
        <div className="hero-enter relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] shadow-2xl min-h-[min(78svh,600px)] sm:min-h-[520px] md:min-h-[580px] flex items-end group">
          <Image
            src="/images/hero-care.jpg"
            alt={t("Smiling Ethiopian patient enjoying connected healthcare from home", "ከቤቷ ሆና በጤና አገልግሎት ደስተኛ የሆነች ታካሚ")}
            fill
            priority
            sizes="(min-width: 1200px) 1152px, 100vw"
            className="object-cover object-[68%_center] md:object-center transition-transform duration-700 group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#15193b]/92 via-[#15193b]/55 to-[#15193b]/15 md:bg-gradient-to-r md:from-[#15193b]/88 md:via-[#15193b]/45 md:to-transparent"
          />

          <div className="relative z-10 w-full p-5 sm:p-10 md:p-14 flex flex-col justify-between gap-8 sm:gap-12">
            <div className="max-w-xl space-y-3.5 sm:space-y-4">
              <h1 className={`font-serif text-[1.85rem] sm:text-5xl md:text-[3.5rem] font-bold tracking-tight text-white ${lang === "am" ? "leading-[1.3]" : "leading-[1.08]"}`}>
                {t("Every day is a chance to feel better", "ሁልጊዜ የተሻለ ጤና የማግኘት ዕድል ነው")}
              </h1>
              <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-md">
                {t(
                  "Video consultations with Ethio Hospital specialists and voice-guided booking in Amharic or English.",
                  "ከኢትዮ ሆስፒታል ስፔሻሊስቶች ጋር የቪዲዮ ምክክር እና በአማርኛ ወይም በእንግሊዝኛ በድምፅ የሚመራ ቀጠሮ።"
                )}
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-2">
                {loggedIn === true ? (
                  <>
                    <Link
                      href="/book"
                      className="btn-animated group/btn inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#141838] hover:bg-primary text-white px-7 py-3.5 text-sm font-semibold"
                    >
                      {t("Book Appointment", "ቀጠሮ ይያዙ")}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new Event("open-assistant"))}
                      className="btn-animated inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-white text-[#1a2042] px-7 py-3.5 text-sm font-semibold shadow-sm"
                    >
                      <Bot className="h-4 w-4 text-primary" />
                      {t("Booking Assistant", "የቀጠሮ ረዳት")}
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/signup"
                      className="btn-animated group/btn inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#141838] hover:bg-primary text-white px-7 py-3.5 text-sm font-semibold"
                    >
                      {t("Get Started", "ይጀምሩ")}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                    </Link>
                    <a
                      href="#specialties"
                      onClick={(e) => scrollToSection(e, "specialties")}
                      className="btn-animated inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-white text-[#1a2042] px-7 py-3.5 text-sm font-semibold shadow-sm"
                    >
                      {t("Explore Specialties", "ስፔሻሊቲዎችን ይመልከቱ")}
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Signature Coral Specialty Carousel Band */}
      <section
        id="specialties"
        className="scroll-mt-20 py-12 md:py-16 text-white"
        style={{ background: "linear-gradient(135deg, #f59a63 0%, #e5753a 100%)" }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div className="max-w-xl space-y-2">
                <h2 className="font-serif text-2xl sm:text-4xl font-bold leading-tight text-white">
                  {t("Care by Ethio specialists, built around you", "በኢትዮ ሆስፒታል ስፔሻሊስቶች የተደገፈ እንክብካቤ")}
                </h2>
                <p className="text-sm sm:text-base text-white/90">
                  {t(
                    "Choose a department below to see what our doctors treat and book a video consultation in minutes.",
                    "ሐኪሞቻችን የሚረዱባቸውን ክፍሎች ይመልከቱና በደቂቃዎች ውስጥ የቪዲዮ ቀጠሮ ይያዙ።"
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2.5 self-start sm:self-end">
                <button
                  type="button"
                  onClick={() => scrollCarousel(-1)}
                  aria-label={t("Previous specialties", "ወደ ኋላ")}
                  className="btn-animated flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#1a2042] hover:bg-white shadow-sm"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel(1)}
                  aria-label={t("Next specialties", "ወደ ፊት")}
                  className="btn-animated flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#1a2042] shadow-sm"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div
              className="edge-fade relative left-1/2 w-screen -translate-x-1/2"
              onMouseEnter={() => {
                hoverRef.current = true
              }}
              onMouseLeave={() => {
                hoverRef.current = false
              }}
              onPointerDown={() => hold(4000)}
              onTouchEnd={() => hold(2500)}
              onFocusCapture={() => hold(6000)}
            >
            <div
              ref={carouselRef}
              className="carousel-pad flex gap-4 overflow-x-auto py-2 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {[...specialtyCards, ...specialtyCards, ...specialtyCards].map((card, i) => {
                const clone = i >= specialtyCards.length
                return (
                <div
                  key={`${card.id}-${i}`}
                  aria-hidden={clone || undefined}
                  className="card-interactive group shrink-0 w-[80vw] max-w-[290px] sm:w-[300px] sm:max-w-none rounded-3xl bg-surface text-ink p-5 flex flex-col justify-between shadow-lg"
                >
                  <div>
                    <span className="inline-block rounded-full bg-peach px-3 py-1 text-xs font-semibold text-accent-dark">
                      {lang === "am" ? card.tagAm : card.tagEn}
                    </span>

                    <div className="my-6 sm:my-7 flex items-center justify-center">
                      <div className="relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full bg-tile transition-transform duration-300 group-hover:scale-105">
                        <span className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-surface shadow-sm transition-transform duration-300 group-hover:rotate-3">
                          <card.icon className="h-7 w-7 sm:h-8 sm:w-8 text-primary" />
                        </span>
                      </div>
                    </div>

                    <h3 className="font-serif text-xl font-bold">{lang === "am" ? card.am : card.en}</h3>
                    <p className="mt-1 text-xs sm:text-sm text-ink/70 leading-relaxed">
                      {lang === "am" ? card.shortAm : card.shortEn}{" "}
                      <button
                        type="button"
                        onClick={() => setModalSpec(card)}
                        tabIndex={clone ? -1 : undefined}
                        className="font-semibold text-accent-dark hover:underline cursor-pointer"
                      >
                        {t("More Details", "ተጨማሪ መረጃ")}
                      </button>
                    </p>
                  </div>

                  <div className="mt-5 border-t border-border/70 pt-4">
                    <Link
                      href={loggedIn ? "/book" : "/signup"}
                      tabIndex={clone ? -1 : undefined}
                      className="btn-animated flex w-full items-center justify-center rounded-full bg-[#1a2042] hover:bg-primary text-white px-5 py-2.5 text-sm font-semibold"
                    >
                      {t("Book", "ቀጠሮ ያዝ")}
                    </Link>
                  </div>
                </div>
                  )
              })}
            </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 3. Interactive 3-Step Experience + Voice Demo */}
      <section id="how-it-works" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-20">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:items-center">
          <Reveal className="order-2 lg:order-1 space-y-5">
            <div>
              <span className="inline-block rounded-full bg-peach px-3.5 py-1 text-xs font-semibold text-accent-dark mb-3">
                {t("Interactive Care Flow", "ቀላል የአጠቃቀም ሂደት")}
              </span>
              <h2 className="font-serif text-2xl sm:text-4xl font-bold leading-tight">
                {t("From symptom to specialist in 3 steps", "ከምልክት እስከ ስፔሻሊስት በ3 ቀላል ደረጃዎች")}
              </h2>
            </div>

            <div className="space-y-3">
              {steps.map((s, idx) => {
                const active = activeStep === idx
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    aria-pressed={active}
                    className={`w-full text-left rounded-2xl border p-4 transition-all duration-200 flex items-start gap-3.5 cursor-pointer ${
                      active
                        ? "border-primary bg-tile shadow-sm sm:translate-x-1"
                        : "border-border bg-surface hover:border-primary/40 hover:bg-tile/40"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                        active ? "bg-primary" : "bg-tile text-primary"
                      }`}
                    >
                      {s.num}
                    </span>
                    <div>
                      <p className="font-bold text-sm sm:text-base">{lang === "am" ? s.titleAm : s.titleEn}</p>
                      <p className="text-xs sm:text-sm text-ink/65 mt-0.5">{lang === "am" ? s.descAm : s.descEn}</p>
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={toggleSampleVoice}
                className={`btn-animated inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full px-5 py-3 sm:py-2.5 text-sm font-semibold ${
                  playingSample
                    ? "bg-accent text-on-accent"
                    : "border border-border bg-surface text-ink hover:border-primary"
                }`}
              >
                <Volume2 className={`h-4 w-4 ${playingSample ? "animate-pulse" : "text-primary"}`} />
                {playingSample ? t("Stop voice sample", "ድምፁን አቁም") : t("Hear Amharic / English Assistant", "የረዳቱን ድምፅ ይስሙ")}
              </button>
              <Link
                href={loggedIn ? "/book" : "/signup"}
                className="btn-animated inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-primary hover:underline px-2 py-2"
              >
                {loggedIn ? t("Open booking page", "ቀጠሮ ይያዙ") : t("Create free account", "ነፃ አካውንት ይክፈቱ")}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>

          <Reveal variant="scale" delay={120} className="order-1 lg:order-2">
            <div className="card p-2 sm:p-2.5 overflow-hidden group relative">
              <div className="relative aspect-[16/11] overflow-hidden rounded-2xl bg-tile">
                <Image
                  key={currentStep.image}
                  src={currentStep.image}
                  alt={lang === "am" ? currentStep.titleAm : currentStep.titleEn}
                  fill
                  sizes="(min-width: 1024px) 580px, 100vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#15193b]/80 via-[#15193b]/15 to-transparent" />
                <div className="absolute bottom-3.5 left-3.5 right-3.5 sm:bottom-5 sm:left-5 sm:right-5 flex items-center justify-between gap-3 text-white">
                  <div>
                    <span className="inline-block rounded-full bg-white/20 backdrop-blur-sm px-3 py-1 text-[11px] font-semibold mb-1">
                      {lang === "am" ? currentStep.badgeAm : currentStep.badgeEn}
                    </span>
                    <p className="font-serif text-base sm:text-xl font-bold">
                      {lang === "am" ? currentStep.titleAm : currentStep.titleEn}
                    </p>
                  </div>
                  <span className="float-gentle hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg">
                    <currentStep.icon className="h-5 w-5" />
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 4. Real Stories / Patient Journeys — Editorial Card Row */}
      <section id="stories" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-16">
        <Reveal>
          <div className="text-center max-w-xl mx-auto mb-8 md:mb-10">
            <h2 className="font-serif text-2xl sm:text-4xl font-bold mb-2">
              {t("Real stories, real comfort", "እውነተኛ ታሪኮች፣ ምቹ እንክብካቤ")}
            </h2>
            <p className="text-sm text-ink/60">
              {t(
                "Illustrative examples showing how patients across Ethiopia connect with Ethio Hospital online.",
                "ታካሚዎች በመላው ኢትዮጵያ ከኢትዮ ሆስፒታል ጋር እንዴት እንደሚገናኙ የሚያሳዩ ምሳሌዎች።"
              )}
            </p>
          </div>
        </Reveal>

        <div
          className="edge-fade relative left-1/2 w-screen -translate-x-1/2"
          onMouseEnter={() => {
            hoverStoriesRef.current = true
          }}
          onMouseLeave={() => {
            hoverStoriesRef.current = false
          }}
          onPointerDown={() => holdStories(4000)}
          onTouchEnd={() => holdStories(2500)}
        >
        <div
          ref={storiesRef}
          className="carousel-pad flex gap-4 overflow-x-auto py-2 pb-4 [scrollbar-width:none] sm:gap-5 [&::-webkit-scrollbar]:hidden"
        >
          {[...stories, ...stories, ...stories].map((story, idx) => {
          const clone = idx >= stories.length
          return (
            <div key={`${story.nameEn}-${idx}`} aria-hidden={clone || undefined} className="w-[86%] max-w-[360px] shrink-0 sm:w-[340px]">
              <div className="card-interactive h-full rounded-3xl border border-accent/20 bg-peach/45 p-5 sm:p-6 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-ink">5.0</span>
                    <div className="flex items-center gap-0.5 text-accent">
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star key={i} className="h-4 w-4 fill-current" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-ink/85">
                    &ldquo;{lang === "am" ? story.quoteAm : story.quoteEn}&rdquo;
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sidebar text-xs font-bold text-white">
                      {story.initials}
                    </span>
                    <div>
                      <p className="text-sm font-bold">{lang === "am" ? story.nameAm : story.nameEn}</p>
                      <p className="text-xs text-ink/60">{lang === "am" ? story.cityAm : story.cityEn}</p>
                    </div>
                  </div>
                  <span aria-hidden="true" className="font-serif text-4xl leading-none text-accent/45 select-none">
                    &rdquo;
                  </span>
                </div>
              </div>
            </div>
          )})}
          </div>
        </div>

        <Reveal delay={120}>
          <div className="mt-8 text-center">
            <Link
              href={loggedIn ? "/book" : "/signup"}
              className="btn-animated inline-block w-full sm:w-auto rounded-full bg-accent hover:bg-accent-dark text-on-accent px-7 py-3 text-sm font-semibold"
            >
              {loggedIn ? t("Book Your Visit", "ቀጠሮ ይያዙ") : t("Create Free Account", "ነፃ አካውንት ይክፈቱ")}
            </Link>
          </div>
        </Reveal>
      </section>

      {/* 5. FAQ Accordion */}
      <section id="faq" className="scroll-mt-20 max-w-3xl mx-auto px-4 sm:px-6 py-8 md:py-12">
        <Reveal>
          <div className="text-center mb-8">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold mb-2">
              {t("Frequently Asked Questions", "ተደጋጋሚ ጥያቄዎች")}
            </h2>
            <p className="text-sm text-ink/60">
              {t("Quick answers before you book your first video consultation.", "የመጀመሪያውን የቪዲዮ ምክክር ከመያዝዎ በፊት ፈጣን መልሶች።")}
            </p>
          </div>
        </Reveal>
        <Reveal delay={80}>
          <div className="space-y-3">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div key={item.qEn} className="card overflow-hidden transition-colors hover:border-primary/40">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left font-semibold text-sm sm:text-base hover:bg-tile/50 transition-colors cursor-pointer"
                  >
                    <span>{lang === "am" ? item.qAm : item.qEn}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-primary transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <p className="border-t border-border/60 px-4 sm:px-5 py-4 text-sm text-ink/70 leading-relaxed">
                      {lang === "am" ? item.aAm : item.aEn}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </Reveal>
      </section>

      {/* 6. Bold Centered Final CTA */}
      <Reveal>
        <section className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-16 text-center space-y-4">
          <h2 className="font-serif text-3xl sm:text-5xl font-bold leading-tight tracking-tight">
            {t("Ready to take charge of your health?", "ጤናዎን በቀላሉ ለመከታተል ዝግጁ ነዎት?")}
          </h2>
          <p className="text-sm sm:text-base text-ink/60 max-w-lg mx-auto">
            {t(
              "Start with our Amharic & English voice assistant or pick your doctor and time directly online.",
              "በአማርኛ እና በእንግሊዝኛ በድምፅ ረዳታችን ይጀምሩ ወይም ሐኪምዎን እና ሰዓትዎን በቀጥታ ይምረጡ።"
            )}
          </p>
          <div className="pt-2">
            <Link
              href={loggedIn ? "/book" : "/signup"}
              className="btn-animated group inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-accent hover:bg-accent-dark text-on-accent px-8 py-3.5 text-sm font-semibold"
            >
              {loggedIn ? t("Book Appointment", "ቀጠሮ ይያዙ") : t("Get Started", "ይጀምሩ")}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </section>
      </Reveal>

      {/* Specialty Details Modal */}
      {modalSpec && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setModalSpec(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="spec-modal-title"
            className="card max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-peach text-accent-dark">
                  <modalSpec.icon className="h-5 w-5" />
                </span>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-accent-dark">
                    {lang === "am" ? modalSpec.tagAm : modalSpec.tagEn}
                  </span>
                  <h3 id="spec-modal-title" className="font-serif text-xl font-bold">
                    {lang === "am" ? modalSpec.am : modalSpec.en}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalSpec(null)}
                aria-label={t("Close", "ዝጋ")}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-tile text-ink/70 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-sm text-ink/75 leading-relaxed">
              {lang === "am" ? modalSpec.descAm : modalSpec.descEn}
            </p>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-ink/55 mb-2">
                {t("Common reasons to book", "ለቀጠሮ የተለመዱ ምክንያቶች")}
              </p>
              <div className="flex flex-wrap gap-2">
                {(lang === "am" ? modalSpec.symptomsAm : modalSpec.symptomsEn).map((sym) => (
                  <span key={sym} className="rounded-full bg-tile px-3 py-1 text-xs font-medium text-ink">
                    {sym}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-4">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-primary">
                <Clock className="h-4 w-4 text-accent-dark" />
                {t("Video Consultation", "የቪዲዮ ምክክር")}
              </span>
              <Link
                href={loggedIn ? "/book" : "/signup"}
                onClick={() => setModalSpec(null)}
                className="btn-animated rounded-full bg-primary hover:bg-primary-dark text-white px-5 py-2.5 text-sm font-semibold"
              >
                {t("Book Now", "አሁን ይያዙ")}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
