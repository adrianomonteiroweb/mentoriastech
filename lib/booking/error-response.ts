import { NextResponse } from "next/server"
import { BookingRequestError } from "@/lib/booking/drafts"
import { ToolRateLimitError } from "@/lib/utils/tool-rate-limit"
import { UploadError } from "@/lib/utils/upload"

/** Resposta padrão das rotas de solicitação de mentoria. */
export function bookingErrorResponse(error: unknown, logTag: string) {
  if (error instanceof BookingRequestError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof UploadError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  if (error instanceof ToolRateLimitError) {
    return NextResponse.json(
      { error: "Muitas tentativas neste dispositivo. Tente novamente amanhã." },
      { status: 429 },
    )
  }
  console.error(`${logTag} Error:`, error)
  return NextResponse.json({ error: "Erro ao processar solicitação" }, { status: 500 })
}
