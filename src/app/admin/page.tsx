"use client"
import { useRequireRole } from "@/lib/useRequireRole"
import { useLang } from "@/lib/useLang"
import LoadingSpinner from "@/components/LoadingSpinner"
import AdminDashboardView from "@/components/admin/AdminDashboardView"

export default function AdminDashboardPage() {
  const allowed = useRequireRole(["admin"])
  const { t } = useLang()

  if (!allowed) return <LoadingSpinner label={t("Checking access...", "ፈቃድ እየተረጋገጠ ነው...")} />
  return <AdminDashboardView />
}
