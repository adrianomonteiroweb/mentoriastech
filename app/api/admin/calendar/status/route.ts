import { NextResponse } from "next/server"
import { eq } from "drizzle-orm"
import { requireMentorAccess, getMentorId } from "@/lib/utils/auth"
import { db, sitePrivateSettings } from "@/lib/db"
import {
  getCalendarRedirectUri,
  getMentorCalendarStatus,
  googleCalendarSettingKey,
} from "@/lib/google-calendar"

// GET: status da integração Google Calendar do mentor da sessão (sem token).
// Valida a conexão de fato (renova o access token) para não exibir
// "conectado" quando o Google recusa as credenciais.
export async function GET(request: Request) {
  try {
    const profile = await requireMentorAccess()
    const mentorId = getMentorId(profile)
    const redirectUri = getCalendarRedirectUri(new URL(request.url).origin)

    const status = await getMentorCalendarStatus(mentorId)

    if (!status.connected) {
      return NextResponse.json({
        connected: false,
        email: null,
        connected_at: null,
        source: null,
        healthy: false,
        health_error: null,
        redirect_uri: redirectUri,
      })
    }

    let connectedAt: string | null = null
    if (status.source === "mentor") {
      const [setting] = await db
        .select()
        .from(sitePrivateSettings)
        .where(eq(sitePrivateSettings.key, googleCalendarSettingKey(mentorId)))
        .limit(1)
      connectedAt = (setting?.value as { connected_at?: string } | undefined)?.connected_at ?? null
    }

    return NextResponse.json({
      connected: true,
      email: status.email,
      connected_at: connectedAt,
      source: status.source,
      healthy: status.healthy,
      health_error: status.error,
      redirect_uri: redirectUri,
    })
  } catch (error) {
    const status = (error as { status?: number }).status || 500
    const message = (error as Error).message || "Erro interno"
    return NextResponse.json({ error: message }, { status })
  }
}
