"use client"
import { useState, useSyncExternalStore, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  CalendarCheck,
  CalendarPlus,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Stethoscope,
  X,
  type LucideIcon,
} from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth, type Role } from "@/components/AuthProvider"
import NavBar from "@/components/NavBar"
import Footer from "@/components/PublicFooter"
import ThemeToggle from "@/components/ThemeToggle"
import LanguageToggle from "@/components/LanguageToggle"
import { useLang } from "@/lib/useLang"
import LoadingSpinner from "@/components/LoadingSpinner"
import AssistantWidget from "@/components/assistant/AssistantWidget"

interface NavItem {
  href: string
  label: string
  am: string
  icon: LucideIcon
}

const navByRole: Record<Role, NavItem[]> = {
  patient: [
    { href: "/", label: "Home", am: "መነሻ", icon: LayoutDashboard },
    { href: "/doctors", label: "Doctors", am: "ሐኪሞች", icon: Stethoscope },
    { href: "/book", label: "Book Appointment", am: "ቀጠሮ ይያዙ", icon: CalendarPlus },
    { href: "/my-appointments", label: "My Appointments", am: "ቀጠሮዎቼ", icon: CalendarCheck },
    { href: "/records", label: "Records", am: "የሕክምና መዝገብ", icon: FileText },
    { href: "/symptom-check", label: "Symptom Checker", am: "የሕመም ምልክት መፈተሻ", icon: MessageCircle },
    { href: "/voice-check", label: "Voice Checker", am: "በድምፅ መፈተሻ", icon: Mic },
  ],
  doctor: [
    { href: "/", label: "Home", am: "መነሻ", icon: LayoutDashboard },
    { href: "/dashboard", label: "Appointments", am: "ቀጠሮዎች", icon: CalendarCheck },
  ],
  admin: [
    { href: "/", label: "Home", am: "መነሻ", icon: LayoutDashboard },
    { href: "/admin", label: "Admin Dashboard", am: "የአስተዳዳሪ ዳሽቦርድ", icon: ShieldCheck },
  ],
}

const STORAGE_KEY = "sidebar-collapsed"
const CHANGE_EVENT = "sidebar-change"

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

function getSnapshot() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1"
  } catch {
    return false
  }
}

function getServerSnapshot() {
  return false
}

function setCollapsed(value: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, value ? "1" : "0")
  } catch {
    return
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function SidebarBody({
  compact,
  headerAction,
  onNavigate,
}: {
  compact: boolean
  headerAction: ReactNode
  onNavigate?: () => void
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { t } = useLang()
  const { role, fullName } = useAuth()
  const items = role ? navByRole[role] : []

  async function handleLogout() {
    onNavigate?.()
    await supabase.auth.signOut()
    router.push("/login")
  }

  return (
    <>
      <div
        className={`flex ${
          compact ? "flex-col items-center gap-3" : "items-center justify-between gap-2"
        } px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-4`}
      >
        <Link href="/" onClick={onNavigate} className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-full bg-primary shrink-0" />
          {!compact && <span className="font-serif font-bold text-lg tracking-tight truncate">Ethio Telemedicine</span>}
        </Link>
        {headerAction}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {items.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={compact ? t(item.label, item.am) : undefined}
              aria-label={t(item.label, item.am)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                compact ? "justify-center" : ""
              } ${active ? "bg-primary text-white" : "text-ink/70 hover:bg-tile hover:text-ink"}`}
            >
              <item.icon className="w-5 h-5 shrink-0" />
              {!compact && <span className="truncate">{t(item.label, item.am)}</span>}
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-border p-3 space-y-2">
        {!compact && fullName && <p className="px-3 text-xs text-ink/50 truncate">{fullName}</p>}
        <div className={`flex items-center ${compact ? "justify-center" : "justify-between px-3"}`}>
          {!compact && <span className="text-sm text-ink/70">{t("Theme", "ገጽታ")}</span>}
          <ThemeToggle />
        </div>
        {!compact && <LanguageToggle />}
        <button
          type="button"
          onClick={handleLogout}
          title={compact ? t("Log Out", "ይውጡ") : undefined}
          aria-label={t("Log Out", "ይውጡ")}
          className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink/70 hover:bg-tile hover:text-red-600 transition-colors ${
            compact ? "justify-center" : ""
          }`}
        >
          <LogOut className="w-5 h-5 shrink-0" />
          {!compact && <span>{t("Log Out", "ይውጡ")}</span>}
        </button>
      </div>
    </>
  )
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { loading, role } = useAuth()
  const pathname = usePathname()
  const { t } = useLang()
  const collapsed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const [mobileOpen, setMobileOpen] = useState(false)
  const inCall = pathname.startsWith("/call/")

  if (loading) return <LoadingSpinner label="Loading..." />

  if (!role) {
    return (
      <div className="flex flex-col flex-1">
        <NavBar />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    )
  }

  const iconButton =
    "w-9 h-9 rounded-xl flex items-center justify-center text-ink/60 hover:bg-tile hover:text-ink transition-colors shrink-0"

  return (
    <div className="flex flex-1 min-h-screen">
      <aside
        className={`hidden md:flex sticky top-0 h-screen shrink-0 flex-col bg-surface border-r border-border transition-[width] duration-200 ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <SidebarBody
          compact={collapsed}
          headerAction={
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? t("Expand sidebar", "ማውጫውን ዘርጋ") : t("Collapse sidebar", "ማውጫውን አጥብብ")}
              title={collapsed ? t("Expand sidebar", "ማውጫውን ዘርጋ") : t("Collapse sidebar", "ማውጫውን አጥብብ")}
              className={iconButton}
            >
              {collapsed ? <PanelLeftOpen className="w-5 h-5" /> : <PanelLeftClose className="w-5 h-5" />}
            </button>
          }
        />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setMobileOpen(false)} />
      )}
      <aside
        aria-hidden={!mobileOpen}
        className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-surface border-r border-border transition-transform duration-200 md:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarBody
          compact={false}
          onNavigate={() => setMobileOpen(false)}
          headerAction={
            <button type="button" onClick={() => setMobileOpen(false)} aria-label={t("Close menu", "ማውጫውን ዝጋ")} className={iconButton}>
              <X className="w-5 h-5" />
            </button>
          }
        />
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <div
          className={`${
            inCall ? "hidden" : "md:hidden"
          } sticky top-0 z-30 flex items-center gap-3 bg-surface border-b border-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]`}
        >
          <button type="button" onClick={() => setMobileOpen(true)} aria-label={t("Open menu", "ማውጫውን ክፈት")} className={iconButton}>
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-serif font-bold tracking-tight">Ethio Telemedicine</span>
          <span className="ml-auto"><LanguageToggle /></span>
        </div>
        <main className={`flex-1 ${inCall ? "" : "pb-20 md:pb-0"}`}>{children}</main>
      </div>

      <AssistantWidget />
    </div>
  )
}