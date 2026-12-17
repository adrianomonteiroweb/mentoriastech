import { config } from "dotenv"
config({ path: ".env.local" })
config()
import { randomUUID } from "crypto"
import { neon } from "@neondatabase/serverless"
import { TOPIC_CATALOG } from "../lib/booking/topic-catalog"
import { normalizeTopicName } from "../lib/booking/topic-groups"

// Deixa no sistema apenas os 8 temas do catalogo (lib/booking/topic-catalog.ts):
// 4 marcados para a Karla e 4 para o Adriano. Os demais sao ARQUIVADOS: somem de
// todas as telas, mas continuam dando nome as mentorias antigas.
//
// Simulacao (padrao):  pnpm db:apply:topics --karla=<email> --adriano=<email>
// Gravar:              pnpm db:apply:topics --karla=<email> --adriano=<email> --apply
//
// Carga inicial. Rodar depois que o admin criar outros temas os arquivaria: confira
// a simulacao. Mentorias pagas (paid_mentorships) nao sao tocadas.

function readArg(name: string): string {
  const prefix = `--${name}=`
  const value = process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length).trim()
  if (!value) throw new Error(`Informe --${name}=<email do mentor>`)
  return value.toLowerCase()
}

type TopicRow = { id: string; name: string; is_active: boolean }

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

  const existing = (await sql`
    SELECT id, name, is_active FROM mentoring_topics
    WHERE archived_at IS NULL
    ORDER BY is_active DESC, created_at
  `) as TopicRow[]
  const links = await sql`SELECT mentor_id, topic_id FROM mentor_topics`

  const queries = []
  const kept = new Set<string>()
  for (const mentor of mentors) {
    console.log(`${mentor.name} (${mentor.track})`)
    for (const [index, topic] of TOPIC_CATALOG.entries()) {
      if (topic.track !== mentor.track) continue
      const row = existing.find((t) => normalizeTopicName(t.name) === normalizeTopicName(topic.name))
      const id = row?.id ?? randomUUID()
      kept.add(id)
      console.log(`  ${row ? "~ manter    " : "+ criar     "} ${topic.name}`)
      queries.push(sql`
        INSERT INTO mentoring_topics (id, name, category, description, track, is_active, sort_order)
        VALUES (${id}, ${topic.name}, 'free', ${topic.description}, ${topic.track}, true, ${index + 1})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name, category = 'free', description = EXCLUDED.description,
          track = EXCLUDED.track, is_active = true, sort_order = EXCLUDED.sort_order, mentor_id = NULL
      `)
      for (const link of links) {
        if (link.topic_id !== id || link.mentor_id === mentor.id) continue
        console.log("    desmarcar de outro mentor")
        queries.push(sql`
          DELETE FROM mentor_topics WHERE topic_id = ${id} AND mentor_id = ${link.mentor_id}
        `)
      }
      queries.push(sql`
        INSERT INTO mentor_topics (mentor_id, topic_id) VALUES (${mentor.id}, ${id})
        ON CONFLICT DO NOTHING
      `)
    }
    console.log()
  }

  console.log("Sair do sistema (historico preservado)")
  for (const row of existing) {
    if (kept.has(row.id)) continue
    console.log(`  - arquivar   ${row.name}${row.is_active ? "" : " (ja inativo)"}`)
    queries.push(sql`
      UPDATE mentoring_topics SET is_active = false, archived_at = now() WHERE id = ${row.id}
    `)
    queries.push(sql`DELETE FROM mentor_topics WHERE topic_id = ${row.id}`)
  }
  console.log()

  if (!apply) {
    console.log("Nada foi gravado. Rode de novo com --apply para gravar.")
    return
  }
  await sql.transaction(queries)
  console.log("Gravado: o sistema ficou com os 8 temas.")
}

main().catch((err) => {
  console.error("Erro:", err instanceof Error ? err.message : err)
  process.exit(1)
})
