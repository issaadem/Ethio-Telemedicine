import { createClient } from "@supabase/supabase-js"

function createUserClient(accessToken: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return null
  return createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function getAuthContext(request: Request) {
  const authHeader = request.headers.get("authorization") ?? ""
  const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : ""
  if (!accessToken) return null
  const supabase = createUserClient(accessToken)
  if (!supabase) return null
  const { data, error } = await supabase.auth.getUser(accessToken)
  if (error || !data.user) return null
  return { user: data.user, supabase }
}

export async function getUserFromRequest(request: Request) {
  const context = await getAuthContext(request)
  return context ? context.user : null
}