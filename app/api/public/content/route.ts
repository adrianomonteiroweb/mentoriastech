import { NextResponse } from "next/server"
import { eq, or, sql } from "drizzle-orm"
import { z } from "zod"
import { contentCategories, contentItems, db } from "@/lib/db"
import { toContentItem } from "@/lib/db/mappers"
import {
  enforcePublicPostRateLimit,
  PUBLIC_POST_MAX_BODY_BYTES,
  publicPostErrorResponse,
  readLimitedJson,
} from "@/lib/utils/public-post"

const LOG_TAG = "[public/content]"
const RATE_LIMIT_TARGET = "public_content_post"

const httpUrl = z
  .string()
  .trim()
  .url()
  .max(2000)
  .refine((value) => /^https?:\/\//i.test(value), "A URL deve usar http ou https")

const linkItemSchema = z
  .object({
    url: httpUrl,
    label: z.string().trim().min(1).max(200),
  })
  .strict()

const publicContentSchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(2000).optional(),
    content_type: z.enum(["article", "video", "link", "pdf"]),
    url: httpUrl.optional(),
    article_body: z.string().trim().min(1).max(20000).optional(),
    links: z.array(linkItemSchema).max(20).optional(),
    category_id: z.string().uuid().optional(),
    category: z.string().trim().min(1).max(120).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.content_type !== "article" && !data.url) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["url"],
        message: "url é obrigatória para video, link e pdf",
      })
    }
    if (data.content_type === "article" && !data.article_body) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["article_body"],
        message: "article_body é obrigatório para article",
      })
    }
    if (!data.category_id && !data.category) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["category"],
        message: "Informe category_id ou category (nome ou slug)",
      })
    }
  })

async function resolveCategoryId(input: {
  category_id?: string
  category?: string
}): Promise<string | null> {
  const condition = input.category_id
    ? eq(contentCategories.id, input.category_id)
    : or(
        eq(contentCategories.slug, input.category!.toLowerCase()),
        sql`lower(${contentCategories.name}) = lower(${input.category!})`,
      )

  const [row] = await db
    .select({ id: contentCategories.id })
    .from(contentCategories)
    .where(condition)
    .limit(1)

  return row?.id ?? null
}

// POST publico SEM token: automacao externa publica conteudos direto
// (is_published = true, decisao do dono). Mitigacoes: corpo <= 32 KB, rate
// limit por IP, dedupe por url e categoria obrigatoriamente existente.
export async function POST(request: Request) {
  try {
    const declared = Number(request.headers.get("content-length") || 0)
    if (declared > PUBLIC_POST_MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Corpo muito grande" }, { status: 413 })
    }

    const createdBy = process.env.CONTENT_BOT_PROFILE_ID || process.env.JOBS_BOT_PROFILE_ID
    if (!createdBy) {
      console.error(`${LOG_TAG} CONTENT_BOT_PROFILE_ID/JOBS_BOT_PROFILE_ID nao configurado`)
      return NextResponse.json({ error: "Perfil do bot nao configurado" }, { status: 500 })
    }

    await enforcePublicPostRateLimit(request, RATE_LIMIT_TARGET)

    const body = await readLimitedJson(request)
    const parsed = publicContentSchema.safeParse(body)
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

    const categoryId = await resolveCategoryId(parsed.data)
    if (!categoryId) {
      return NextResponse.json(
        { error: "Categoria não encontrada" },
        { status: 400 },
      )
    }

    if (parsed.data.url) {
      const existing = await db
        .select({ id: contentItems.id })
        .from(contentItems)
        .where(eq(contentItems.url, parsed.data.url))
        .limit(1)

      if (existing.length > 0) {
        return NextResponse.json(
          { error: "Este conteúdo já foi cadastrado com esta URL." },
          { status: 409 },
        )
      }
    }

    const [data] = await db
      .insert(contentItems)
      .values({
        categoryId,
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        contentType: parsed.data.content_type,
        url: parsed.data.url ?? null,
        links: parsed.data.links ?? null,
        articleBody: parsed.data.article_body ?? null,
        isPublished: true,
        createdBy,
      })
      .returning()

    console.log(`${LOG_TAG} conteudo publicado`, {
      id: data.id,
      content_type: parsed.data.content_type,
      url: parsed.data.url ?? null,
    })

    return NextResponse.json({ data: toContentItem(data) }, { status: 201 })
  } catch (error) {
    return publicPostErrorResponse(error, LOG_TAG)
  }
}
