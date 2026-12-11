import { randomUUID } from "crypto"
import { eq } from "drizzle-orm"
import type { z } from "zod"
import { db, jobs } from "@/lib/db"
import { buildSyncJobStacksStatement, resolveJobCompanyId } from "@/lib/db/job-taxonomy"
import { getJobSourcePostedAt } from "@/lib/job-active-time"
import { normalizeCityKey, normalizeCountryCode, parseJobLocation } from "@/lib/job-location"
import { inferInclusionTags, inferJobArea, inferJobLevel } from "@/lib/job-areas"
import { canonicalizeStackTags } from "@/lib/job-stacks"
import type { jobShareSchema } from "@/lib/job-validation"

export type ShareInput = z.output<typeof jobShareSchema>

export type CreateSharedJobOptions = {
  postedBy: string
  status: "pending" | "approved"
  approvedBy?: string | null
  approvedAt?: Date | null
  /** Prefixo dos logs, ex.: "[jobs/share]" */
  logTag?: string
}

export type CreateSharedJobResult = {
  data: typeof jobs.$inferSelect | null
  companyId: string | null
  countryCode: string | null
  stacksCount: number
}

/**
 * Localidade normalizada da vaga. O bot do LinkedIn manda os campos prontos;
 * Glassdoor e cadastro manual mandam so o `location` livre, entao aqui fazemos
 * o parse no servidor. E isso que poe as vagas das outras origens nos mesmos
 * graficos sem precisar mexer nos outros bots.
 */
export function resolveLocation(input: ShareInput) {
  const parsed = parseJobLocation(input.location, {
    isInternational: input.is_international,
  })

  const city = input.city ?? parsed.city
  const countryCode = normalizeCountryCode(input.country_code) ?? parsed.countryCode

  return {
    city,
    cityKey: normalizeCityKey(city),
    region: input.region ?? parsed.region,
    countryName: input.country ?? parsed.countryName,
    countryCode,
    // Só usado quando o payload NÃO traz job_type — nunca sobrescreve o
    // explícito.
    workModelHint: parsed.workModelHint,
  }
}

/** true quando ja existe vaga com este link de candidatura (dedupe). */
export async function jobExistsByApplicationUrl(applicationUrl: string): Promise<boolean> {
  const existing = await db
    .select({ id: jobs.id })
    .from(jobs)
    .where(eq(jobs.applicationUrl, applicationUrl))
    .limit(1)
  return existing.length > 0
}

/**
 * Nucleo da indicacao de vaga (usado por /api/jobs/share e /api/public/jobs):
 * taxonomia (empresa + stacks), localidade, inferencias de area/nivel/inclusao e
 * insert atomico (db.batch) com fallback. Nao faz dedupe nem autenticacao.
 */
export async function createSharedJob(
  input: ShareInput,
  options: CreateSharedJobOptions,
): Promise<CreateSharedJobResult> {
  const logTag = options.logTag ?? "[jobs/share]"

  // --- Taxonomia -------------------------------------------------------------
  // Regra que governa este bloco inteiro: ENRIQUECIMENTO NUNCA PODE CUSTAR UMA
  // VAGA. Nenhuma falha aqui pode virar um nao-201; no pior caso a vaga entra
  // sem empresa/stacks vinculadas e o backfill (idempotente) reconcilia.
  let companyId: string | null = null
  try {
    companyId = await resolveJobCompanyId(input.company, input.company_url)
  } catch (error) {
    console.error(`${logTag} falha ao resolver empresa`, {
      company: input.company,
      message: (error as Error).message,
    })
  }

  let location: ReturnType<typeof resolveLocation>
  try {
    location = resolveLocation(input)
  } catch (error) {
    console.error(`${logTag} falha ao parsear localidade`, {
      message: (error as Error).message,
    })
    location = {
      city: null,
      cityKey: null,
      region: null,
      countryName: null,
      countryCode: null,
      workModelHint: null,
    }
  }

  const stacks = canonicalizeStackTags(input.stack_tags)

  // Area, inclusao e senioridade saem do titulo aqui mesmo: e CPU puro, sem
  // ida ao banco, e e o que permite classificar as ~1500 vagas/dia sem pedir
  // nada de novo ao bot (o payload dele e `.strict()`, e um campo novo
  // derrubaria o insert com 400 — que o bot trata como falha sem retry).
  const area = inferJobArea({
    title: input.title,
    stackTags: input.stack_tags,
    legacyCategory: input.category,
  })

  const inclusionTags = inferInclusionTags({
    title: input.title,
    legacyCategory: input.category,
    recommendationNote: input.recommendation_note,
  })

  // O default 'junior' daqui era o que mais poluia o filtro de nivel: toda
  // vaga que o bot nao classificava entrava como junior, bem no filtro de
  // quem esta comecando. Nivel EXPLICITO do bot continua ganhando sempre.
  const inferredLevel = input.level ? null : inferJobLevel(input.title, area.specialty)

  // O id vem do cliente (padrao de lib/db/sim.ts) para que o insert da vaga e
  // o vinculo das stacks NAO tenham dependencia de dados entre si — so assim
  // as duas escritas cabem num db.batch, que e a unica atomicidade disponivel
  // no driver neon-http (ele nao suporta transacao interativa).
  const jobId = randomUUID()

  const values = {
    id: jobId,
    title: input.title,
    company: input.company || null,
    companyId,
    // Campos enriquecidos pelo bot de busca (opcionais). Quando ausentes,
    // caem no default da coluna (stackTags [], jobType "remote").
    description: input.description ?? null,
    location: input.location ?? null,
    city: location.city,
    cityKey: location.cityKey,
    region: location.region,
    countryName: location.countryName,
    countryCode: location.countryCode,
    stackTags: input.stack_tags ?? [],
    jobType: input.job_type ?? location.workModelHint ?? "remote",
    salaryRange: input.salary_range ?? null,
    requiredLanguage: input.required_language ?? null,
    languageLevel: input.language_level ?? null,
    category: input.category ?? "other",
    recommendationNote: input.recommendation_note,
    applicationUrl: input.application_url,
    level: input.level ?? inferredLevel ?? "junior",
    levelInferred: !input.level && !!inferredLevel,
    areaFamily: area.family,
    areaSpecialty: area.specialty,
    areaSource: area.source,
    inclusionTags,
    isInternational: input.is_international,
    sourcePostedAt: getJobSourcePostedAt(input.active_hours),
    postedBy: options.postedBy,
    status: options.status,
    approvedBy: options.approvedBy ?? null,
    approvedAt: options.approvedAt ?? null,
  }

  const insertJob = db.insert(jobs).values(values)

  if (stacks.length > 0) {
    try {
      // Atomico no Neon: vaga e vinculos caem juntos ou nenhum dos dois.
      await db.batch([insertJob, buildSyncJobStacksStatement(jobId, stacks)])
    } catch (error) {
      console.error(`${logTag} batch com stacks falhou, inserindo so a vaga`, {
        application_url: input.application_url,
        message: (error as Error).message,
      })
      await db.insert(jobs).values(values)
    }
  } else {
    await insertJob
  }

  // Releitura em vez de .returning(): db.batch nao devolve as linhas, e o
  // corpo do 201 precisa continuar IDENTICO (o bot le `data`). O select
  // tambem pega os defaults do banco.
  const [data] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1)

  return {
    data: data ?? null,
    companyId,
    countryCode: location.countryCode,
    stacksCount: stacks.length,
  }
}
