import { NextResponse } from "next/server"
import { toJob } from "@/lib/db/mappers"
import { createSharedJob, jobExistsByApplicationUrl } from "@/lib/jobs/create-shared-job"
import { jobShareSchema } from "@/lib/job-validation"
import {
  enforcePublicPostRateLimit,
  PUBLIC_POST_MAX_BODY_BYTES,
  publicPostErrorResponse,
  readLimitedJson,
} from "@/lib/utils/public-post"

const LOG_TAG = "[public/jobs]"
const RATE_LIMIT_TARGET = "public_jobs_post"

// POST publico SEM token: automacao externa publica vagas direto como
// APROVADAS (decisao do dono). Mitigacoes: corpo <= 32 KB, rate limit por IP,
// dedupe por application_url e o mesmo schema estrito do bot (jobs/share).
export async function POST(request: Request) {
  try {
    const declared = Number(request.headers.get("content-length") || 0)
    if (declared > PUBLIC_POST_MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Corpo muito grande" }, { status: 413 })
    }

    const botProfileId = process.env.JOBS_BOT_PROFILE_ID
    if (!botProfileId) {
      console.error(`${LOG_TAG} JOBS_BOT_PROFILE_ID nao configurado`)
      return NextResponse.json({ error: "Perfil do bot nao configurado" }, { status: 500 })
    }

    await enforcePublicPostRateLimit(request, RATE_LIMIT_TARGET)

    const body = await readLimitedJson(request)
    const parsed = jobShareSchema.safeParse(body)
    if (!parsed.success) {
      console.error(`${LOG_TAG} payload invalido`, {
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
      postedBy: botProfileId,
      status: "approved",
      approvedBy: null,
      approvedAt: new Date(),
      logTag: LOG_TAG,
    })

    if (!data) {
      console.error(`${LOG_TAG} vaga nao encontrada apos insert`)
      return NextResponse.json({ error: "Erro interno" }, { status: 500 })
    }

    console.log(`${LOG_TAG} vaga publicada`, {
      application_url: parsed.data.application_url,
      company_id: companyId,
      country_code: countryCode,
      stacks: stacksCount,
    })

    return NextResponse.json({ data: toJob(data) }, { status: 201 })
  } catch (error) {
    return publicPostErrorResponse(error, LOG_TAG)
  }
}
