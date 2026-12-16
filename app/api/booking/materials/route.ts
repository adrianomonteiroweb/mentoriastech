import { NextResponse } from "next/server"
import { logAuditEvent } from "@/lib/audit"
import { verifyBookingMaterialsToken } from "@/lib/auth/booking-materials-token"
import { MaterialsError, saveProfileMaterials } from "@/lib/booking/materials"
import { UploadError } from "@/lib/utils/upload"

export const runtime = "nodejs"

/** Envio de materiais pelo visitante, com o token recebido em POST /api/booking. */
export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || ""
  const profileId = await verifyBookingMaterialsToken(token)

  if (!profileId) {
    return NextResponse.json(
      { error: "O prazo para enviar por esta tela expirou. Envie por Minhas Mentorias." },
      { status: 401 },
    )
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
  }

  try {
    const { skippedLinks } = await saveProfileMaterials(profileId, formData)

    await logAuditEvent({
      targetUserId: profileId,
      action: "booking_materials_uploaded",
      route: new URL(request.url).pathname,
      request,
      metadata: { skippedLinks },
    })

    return NextResponse.json({ success: true, skippedLinks }, { status: 201 })
  } catch (error) {
    if (error instanceof MaterialsError || error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[booking/materials] Error:", error)
    return NextResponse.json({ error: "Erro ao enviar materiais" }, { status: 500 })
  }
}
