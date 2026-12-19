"use client"
import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import VideoCallRoom from "@/components/VideoCallRoom"
import LoadingSpinner from "@/components/LoadingSpinner"

export default function CallPage() {
  const params = useParams()
  const router = useRouter()
  const appointmentId = params.appointmentId as string
  const [displayName, setDisplayName] = useState("")
  const [role, setRole] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    async function loadUser() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError("You must be logged in to join this call.")
        setLoading(false)
        return
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", user.id)
        .single()

      setDisplayName(profile?.full_name || "Guest")
      setRole(profile?.role || null)
      setLoading(false)
    }
    loadUser()
  }, [])

  function handleCallEnd() {
    if (role === "doctor") {
      router.push("/dashboard")
    } else {
      router.push("/my-appointments")
    }
  }

  if (loading) return <LoadingSpinner label="Loading your call..." />
  if (error) return <p className="p-8 text-danger">{error}</p>

  return (
    <div className="w-full h-dvh flex flex-col md:p-4">
      <h1 className="hidden md:block text-xl font-bold mb-2">Video Consultation</h1>
      <div className="relative flex-1 min-h-0 md:rounded-3xl overflow-hidden"><VideoCallRoom roomId={appointmentId} displayName={displayName} onCallEnd={handleCallEnd} /></div>
    </div>
  )
}