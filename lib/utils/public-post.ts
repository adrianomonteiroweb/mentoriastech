import { NextResponse } from "next/server"
import { enforceToolRateLimit, ToolRateLimitError } from "@/lib/utils/tool-rate-limit"

/** Limite de corpo dos POST publicos (vagas e conteudos). */
export const PUBLIC_POST_MAX_BODY_BYTES = 32 * 1024

const DEFAULT_PUBLIC_POST_DAILY_LIMIT = 500

/** Teto de POSTs por IP em 24h (env PUBLIC_POST_DAILY_LIMIT, default 500). */
export function getPublicPostDailyLimit(): number {
  const raw = Number(process.env.PUBLIC_POST_DAILY_LIMIT)
  return Number.isInteger(raw) && raw > 0 ? raw : DEFAULT_PUBLIC_POST_DAILY_LIMIT
}

export class PublicPostError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = "PublicPostError"
    this.status = status
  }
}

/**
 * Le o corpo JSON respeitando o limite de bytes. Confere o Content-Length
 * declarado e tambem o tamanho real (o header pode faltar em chunked).
 * Lanca PublicPostError 413 (corpo grande) ou 400 (JSON invalido).
 */
export async function readLimitedJson(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") || 0)
  if (declared > PUBLIC_POST_MAX_BODY_BYTES) {
    throw new PublicPostError("Corpo muito grande", 413)
  }

  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > PUBLIC_POST_MAX_BODY_BYTES) {
    throw new PublicPostError("Corpo muito grande", 413)
  }

  try {
    return JSON.parse(text)
  } catch {
    throw new PublicPostError("JSON invalido", 400)
  }
}

/** Rate limit por IP (page_events). Lanca PublicPostError 429 quando estoura. */
export async function enforcePublicPostRateLimit(request: Request, target: string) {
  try {
    await enforceToolRateLimit(request, target, getPublicPostDailyLimit())
  } catch (error) {
    if (error instanceof ToolRateLimitError) {
      throw new PublicPostError(
        "Limite diario de envios atingido para este IP. Tente novamente amanha.",
        429,
      )
    }
    throw error
  }
}

export function publicPostErrorResponse(error: unknown, logTag: string) {
  if (error instanceof PublicPostError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  console.error(`${logTag} erro inesperado`, { message: (error as Error)?.message })
  return NextResponse.json({ error: "Erro interno" }, { status: 500 })
}
