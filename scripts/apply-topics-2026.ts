import { config } from "dotenv"
config({ path: ".env.local" })
config()
import { neon } from "@neondatabase/serverless"
import { TOPIC_CATALOG } from "../lib/booking/topic-catalog"
import { normalizeTopicName } from "../lib/booking/topic-groups"

// Troca os temas gratuitos da Karla e do Adriano pelos 8 do catalogo
// (lib/booking/topic-catalog.ts). Temas antigos sao DESATIVADOS, nunca apagados,
// entao o historico das mentorias continua intacto.
//
// Simulacao (padrao):  pnpm db:apply:topics --karla=<email> --adriano=<email>
// Gravar:              pnpm db:apply:topics --karla=<email> --adriano=<email> --apply
//
// Pode rodar mais de uma vez. Temas pagos e de outros mentores nao sao tocados.

function readArg(name: string): string {
  const prefix = `--${name}=`
  const value = process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length).trim()
  if (!value) throw new Error(`Informe --${name}=<email do mentor>`)
  return value.toLowerCase()
}

type TopicRow = { id: string; name: string; description: string | null; is_active: boolean; sort_order: number }

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error("DATABASE_URL nao configurada.")
  const sql = neon(databaseUrl)
  const apply = process.argv.includes("--apply")

  console.log(`Banco: ${new URL(databaseUrl).host}`)
  console.log(apply ? "Modo: GRAVANDO\n" : "Modo: simulacao (nada sera gravado)\n")

  const plan = [
    { track: "carreira", email: readArg("karla") },
    { track: "tecnico", email: readArg("adriano") },
  ] as const

  // Resolve os dois mentores antes de gravar qualquer coisa.
  const mentors = []
  for (const { track, email } of plan) {
    const [mentor] = await sql`
      SELECT id, full_name, role FROM profiles WHERE lower(email) = ${email} LIMIT 1
    `
    if (!mentor) throw new Error(`Nenhum perfil com o e-mail informado para ${track}.`)
    if (mentor.role !== "mentor" && mentor.role !== "admin") {
      throw new Error(`${mentor.full_name} tem role "${mentor.role}"; esperado mentor ou admin.`)
    }
    mentors.push({ track, id: mentor.id as string, name: mentor.full_name as string })
  }
  if (mentors[0].id === mentors[1].id) throw new Error("Os dois e-mails sao do mesmo perfil.")

  const queries = []
  for (const mentor of mentors) {
    console.log(`${mentor.name} (${mentor.track})`)
    const existing = (await sql`
      SELECT id, name, description, is_active, sort_order FROM mentoring_topics
      WHERE mentor_id = ${mentor.id} AND category = 'free'
      ORDER BY is_active DESC, sort_order, created_at
    `) as TopicRow[]

    const kept = new Set<string>()
    for (const [index, topic] of TOPIC_CATALOG.entries()) {
      if (topic.track !== mentor.track) continue
      const sortOrder = index + 1
      const row = existing.find((t) => normalizeTopicName(t.name) === normalizeTopicName(topic.name))

      if (!row) {
        console.log(`  + criar      ${topic.name}`)
        queries.push(sql`
          INSERT INTO mentoring_topics (name, category, description, is_active, sort_order, mentor_id)
          VALUES (${topic.name}, 'free', ${topic.description}, true, ${sortOrder}, ${mentor.id})
        `)
        continue
      }

      kept.add(row.id)
      const isCurrent =
        row.is_active &&
        row.name === topic.name &&
        row.description === topic.description &&
        row.sort_order === sortOrder
      console.log(`  ${isCurrent ? "= manter    " : "~ atualizar "} ${topic.name}`)
      if (!isCurrent) {
        queries.push(sql`
          UPDATE mentoring_topics
          SET name = ${topic.name}, description = ${topic.description}, is_active = true, sort_order = ${sortOrder}
          WHERE id = ${row.id}
        `)
      }
    }

    for (const row of existing) {
      if (kept.has(row.id) || !row.is_active) continue
      console.log(`  - desativar  ${row.name}`)
      queries.push(sql`UPDATE mentoring_topics SET is_active = false WHERE id = ${row.id}`)
    }
    console.log()
  }

  if (!apply) {
    console.log(`${queries.length} alteracao(oes) pendente(s). Rode de novo com --apply para gravar.`)
    return
  }
  if (queries.length > 0) await sql.transaction(queries)
  console.log(`${queries.length} alteracao(oes) gravada(s).`)
}

main().catch((err) => {
  console.error("Erro:", err instanceof Error ? err.message : err)
  process.exit(1)
})
