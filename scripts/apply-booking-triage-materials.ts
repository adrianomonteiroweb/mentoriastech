import { config } from "dotenv"
config({ path: ".env.local" })
config()
import { readFileSync } from "fs"
import { resolve } from "path"
import { neon } from "@neondatabase/serverless"

// Aplica drizzle/manual/booking_triage_materials.sql: colunas de triagem e de
// materiais em bookings. Idempotente. Rode ANTES de publicar o codigo.

const SQL_FILE = resolve(process.cwd(), "drizzle", "manual", "booking_triage_materials.sql")

const EXPECTED_COLUMNS = [
  "github_url",
  "linkedin_url",
  "mentee_goal",
  "mentee_stage",
  "portfolio_url",
  "resume_id",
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
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bookings'
      AND column_name = ANY(${EXPECTED_COLUMNS})
  `
  const found = columns.map((column) => column.column_name as string)
  const missing = EXPECTED_COLUMNS.filter((column) => !found.includes(column))
  if (missing.length > 0) throw new Error(`Migracao incompleta, faltando: ${missing.join(", ")}`)

  console.log(`Migracao aplicada: ${found.sort().join(", ")}`)
}

main().catch((err) => {
  console.error("Erro:", err)
  process.exit(1)
})
