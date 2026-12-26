import { NextResponse } from "next/server"
import { AuthError } from "@/lib/utils/auth"
import { MenteeAccessError } from "@/lib/utils/mentee-access"
import { ToolRateLimitError } from "@/lib/utils/tool-rate-limit"

export class GroupError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = "GroupError"
  }
}

export function groupErrorResponse(error: unknown, logTag: string) {
  if (
    error instanceof GroupError ||
    error instanceof AuthError ||
    error instanceof MenteeAccessError
  ) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  if (error instanceof ToolRateLimitError) {
    return NextResponse.json(
      { error: "Muitas tentativas neste dispositivo. Tente novamente amanhã." },
      { status: 429 },
    )
  }
  console.error(`${logTag} Error:`, error)
  return NextResponse.json({ error: "Erro interno. Tente novamente." }, { status: 500 })
}
