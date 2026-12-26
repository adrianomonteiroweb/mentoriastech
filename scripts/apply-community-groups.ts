import { config } from "dotenv"
config({ path: ".env.local" })
config()
import { readFileSync } from "fs"
import { resolve } from "path"
import { neon } from "@neondatabase/serverless"

// Aplica drizzle/manual/community_groups.sql: grupos de conversacao e
// pedidos para participar. Idempotente. Rode ANTES de publicar o codigo.

const SQL_FILE = resolve(process.cwd(), "drizzle", "manual", "community_groups.sql")

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error("DATABASE_URL nao configurada.")
  const sql = neon(databaseUrl)

  console.log(`Banco: ${new URL(databaseUrl).host}`)

  const statements = readFileSync(SQL_FILE, "utf8")
    .split("--> statement-breakpoint")
    .map((chunk) => chunk.trim().replace(/;\s*$/, ""))
    .filter(Boolean)
  await sql.transaction(statements.map((statement) => sql.query(statement)))

  const [{ total }] = await sql`SELECT count(*)::int AS total FROM community_groups`
  console.log(`Migracao aplicada. Grupos cadastrados: ${total}`)
}

main().catch((err) => {
  console.error("Erro:", err)
  process.exit(1)
})
