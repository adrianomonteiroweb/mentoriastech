import { config } from "dotenv"
config({ path: ".env.local" })
config()
import { readFileSync } from "fs"
import { resolve } from "path"
import { neon } from "@neondatabase/serverless"

// Aplica drizzle/manual/booking_followup.sql: limite de solicitacoes, rascunhos
// e Acompanhamento. Idempotente. Rode ANTES de publicar o codigo.

const SQL_FILE = resolve(process.cwd(), "drizzle", "manual", "booking_followup.sql")

const EXPECTED = [
  "booking_drafts.hold_until",
  "booking_notes.is_private",
  "booking_tasks.assignee",
  "bookings.requested_at",
  "mentor_settings.note_tags",
]

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error("DATABASE_URL nao configurada.")
  const sql = neon(databaseUrl)

  console.log(`Banco: ${new URL(databaseUrl).host}`)

  const statements = readFileSync(SQL_FILE, "utf8")
    .split("--> statement-breakpoint")
    .map((chunk) => chunk.trim().replace(/;\s*$/, ""))
    .filter(Boolean)
  for (const statement of statements) await sql.query(statement)

  const columns = await sql`
    SELECT table_name || '.' || column_name AS name FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name || '.' || column_name = ANY(${EXPECTED})
  `
  const found = columns.map((column) => column.name as string)
  const missing = EXPECTED.filter((column) => !found.includes(column))
  if (missing.length > 0) throw new Error(`Migracao incompleta, faltando: ${missing.join(", ")}`)

  console.log(`Migracao aplicada: ${found.sort().join(", ")}`)
}

main().catch((err) => {
  console.error("Erro:", err)
  process.exit(1)
})
