"use client"
import Logo from "@/components/Logo"
import { useState, useSyncExternalStore, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  Activity,
  Bell,
  CalendarCheck,
  CalendarPlus,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Stethoscope,
  Wallet,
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
import AlertInboxBanner from "@/components/AlertInboxBanner"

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
  ],
  doctor: [
    { href: "/", label: "Home", am: "መነሻ", icon: LayoutDashboard },
    { href: "/dashboard", label: "Appointments", am: "ቀጠሮዎች", icon: CalendarCheck },
  ],
  admin: [
    { href: "/", label: "Dashboard", am: "ዳሽቦርድ", icon: LayoutDashboard },
    { href: "/admin/live-feed", label: "Live Feed", am: "ቀጥታ ዝርዝር", icon: Activity },
    { href: "/admin/finance", label: "Finance", am: "ፋይናንስ", icon: Wallet },
    { href: "/admin/alerts", label: "Alerts", am: "ማስጠንቀቂያዎች", icon: Bell },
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
          <Logo size={36} variant="white" />
          {!compact && <span className="font-serif font-bold text-lg tracking-tight truncate text-white">{t("Ethio Telemedicine", "ኢትዮ ቴሌሜዲሲን")}</span>}
        </Link>
        {headerAction}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {items.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/" || (role === "admin" && pathname === "/admin")
              : pathname.startsWith(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={compact ? t(item.label, item.am) : undefined}
              aria-label={t(item.label, item.am)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                compact ? "justify-center" : ""
              } ${active ? "bg-white text-[#2C3269] shadow-sm" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
            >
              <item.icon className="w-5 h-5 shrink-0" />
              {!compact && <span className="truncate">{t(item.label, item.am)}</span>}
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-white/15 p-3 space-y-2">
        {!compact && fullName && <p className="px-3 text-xs text-white/60 truncate">{fullName}</p>}
        <div className={`flex items-center ${compact ? "justify-center" : "justify-between px-3"}`}>
          {!compact && <span className="text-sm text-white/75">{t("Theme", "ገጽታ")}</span>}
          <ThemeToggle />
        </div>
        {!compact && <LanguageToggle />}
        <button
          type="button"
          onClick={handleLogout}
          title={compact ? t("Log Out", "ይውጡ") : undefined}
          aria-label={t("Log Out", "ይውጡ")}
          className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/75 hover:bg-white/10 hover:text-white transition-colors ${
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

  const isAuthPage = pathname === "/login" || pathname === "/signup"

  if (loading) return <LoadingSpinner label={t("Loading...", "በመጫን ላይ...")} />

  if (!role) {
    return (
      <div className="flex flex-col flex-1">
        {!isAuthPage && <NavBar />}
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    )
  }

  const iconButton =
    "w-9 h-9 rounded-xl flex items-center justify-center text-white/70 hover:bg-white/10 hover:text-white transition-colors shrink-0"

  return (
    <div className="flex w-full min-w-0 flex-1 min-h-dvh">
      <aside
        className={`hidden md:flex sticky top-0 h-dvh shrink-0 flex-col bg-sidebar text-white border-r border-white/10 transition-[width] duration-200 ${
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
        className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-sidebar text-white border-r border-white/10 transition-transform duration-200 md:hidden ${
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
          } sticky top-0 z-30 w-full px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pointer-events-none`}
        >
          <div className="mobile-bar pointer-events-auto flex w-full items-center gap-3 rounded-2xl bg-sidebar text-white border border-white/15 px-3 py-2.5 shadow-lg">
            <button type="button" onClick={() => setMobileOpen(true)} aria-label={t("Open menu", "ማውጫውን ክፈት")} className={iconButton}>
              <Menu className="w-5 h-5" />
            </button>
            <span className="flex items-center gap-2 min-w-0">
              <Logo size={28} variant="white" />
              <span className="font-serif font-bold tracking-tight truncate">{t("Ethio Telemedicine", "ኢትዮ ቴሌሜዲሲን")}</span>
            </span>
          </div>
        </div>
        <main className={`flex-1 ${inCall ? "" : "pb-20 md:pb-0"}`}>
          {!inCall && <AlertInboxBanner />}
          {children}
        </main>
      </div>

      <AssistantWidget />
    </div>
  )
}
