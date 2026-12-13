import { GoogleGenAI } from "@google/genai"
import { getUserFromRequest } from "@/lib/serverAuth"

export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) {
    return Response.json({ error: "Please log in to use the assistant." }, { status: 401 })
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return Response.json({ error: "The assistant is not configured." }, { status: 500 })
  }

  try {
    const client = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1alpha" },
    })

    const token = await client.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(Date.now() + 60 * 1000).toISOString(),
      },
    })

    return Response.json({ token: token.name })
  } catch {
    return Response.json({ error: "Could not start the voice session." }, { status: 502 })
  }
}