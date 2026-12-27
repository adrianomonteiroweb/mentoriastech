import { NextResponse } from "next/server"
import { buildPublicApiDocs } from "@/lib/groups/public-api-docs"

export const dynamic = "force-dynamic"

/** Spec OpenAPI da API pública de grupos, eventos e locais. */
export function GET() {
  return NextResponse.json(buildPublicApiDocs())
}
