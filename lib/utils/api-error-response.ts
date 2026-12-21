import { NextResponse } from "next/server"
import { AuthError } from "@/lib/utils/auth"

/** Resposta de erro das rotas do painel: só mensagens de acesso chegam ao cliente. */
export function apiErrorResponse(error: unknown, logTag: string) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  console.error(logTag, error)
  return NextResponse.json({ error: "Erro interno" }, { status: 500 })
}
