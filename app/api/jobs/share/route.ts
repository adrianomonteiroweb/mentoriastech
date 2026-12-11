import { NextResponse } from "next/server"
import { toJob } from "@/lib/db/mappers"
import { createSharedJob, jobExistsByApplicationUrl } from "@/lib/jobs/create-shared-job"
import { jobShareSchema } from "@/lib/job-validation"
import { requireRole } from "@/lib/utils/auth"
import { isValidJobsBotToken } from "@/lib/bot-token"

// Limite de corpo: a indicacao e enxuta, mas o bot de busca pode enviar a
// descricao completa da vaga (ate 10k chars) para enriquecer o banco de uma vez.
const MAX_BODY_BYTES = 32 * 1024

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) return forwarded.split(",")[0].trim()
  return request.headers.get("x-real-ip") || "unknown"
}

// POST: indicar vaga. Dois caminhos:
//  - bot externo via Bearer token (publico, autor = perfil bot dedicado)
//  - usuario autenticado da plataforma (fluxo existente, autor = profile.id)
// Em ambos a vaga entra como pendente — admin aprova.
export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get("content-length") || 0)
    if (contentLength > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Corpo muito grande" }, { status: 413 })
    }

    let postedBy: string

    if (await isValidJobsBotToken(request)) {
      const botProfileId = process.env.JOBS_BOT_PROFILE_ID
      if (!botProfileId) {
        console.error("[jobs/share] JOBS_BOT_PROFILE_ID nao configurado")
        return NextResponse.json({ error: "Bot nao configurado" }, { status: 500 })
      }

      postedBy = botProfileId
    } else {
      const profile = await requireRole("admin", "hr", "mentee")
      postedBy = profile.id
    }

    const body = await request.json()

    const parsed = jobShareSchema.safeParse(body)
    if (!parsed.success) {
      // Log explicito das chaves rejeitadas: o bot trata 400 como falha SEM
      // retry, entao uma dessincronia de contrato perde vagas em silencio. Sem
      // esta linha, so se descobre quando alguem estranha a contagem cair.
      console.error("[jobs/share] payload invalido", {
        fieldErrors: Object.keys(parsed.error.flatten().fieldErrors),
        formErrors: parsed.error.flatten().formErrors,
      })
      return NextResponse.json(
        { error: "Dados invalidos", details: parsed.error.flatten() },
        { status: 400 },
      )
    }

    if (await jobExistsByApplicationUrl(parsed.data.application_url)) {
      return NextResponse.json(
        { error: "Esta vaga já foi cadastrada com este link." },
        { status: 409 },
      )
    }

    const { data, companyId, countryCode, stacksCount } = await createSharedJob(parsed.data, {
      postedBy,
      status: "pending",
      approvedBy: null,
      approvedAt: null,
      logTag: "[jobs/share]",
    })

    if (!data) {
      console.error("[jobs/share] vaga nao encontrada apos insert")
      return NextResponse.json({ error: "Erro interno" }, { status: 500 })
    }

    if (postedBy === process.env.JOBS_BOT_PROFILE_ID) {
      console.log("[jobs/share] bot post", {
        application_url: parsed.data.application_url,
        company_id: companyId,
        country_code: countryCode,
        stacks: stacksCount,
        ip: getClientIp(request),
      })
    }

    return NextResponse.json({ data: toJob(data) }, { status: 201 })
  } catch (error) {
    const status = (error as { status?: number }).status || 500
    const message = (error as Error).message || "Erro interno"
    return NextResponse.json({ error: message }, { status })
  }
}
