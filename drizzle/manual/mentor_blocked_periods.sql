-- Dias inteiros bloqueados pelo mentor, valendo para todos os horarios dele.
-- Aplicar com: pnpm db:apply:mentor-blocked-periods
-- Idempotente. Precisa rodar ANTES do deploy. Nao muda nada para o codigo antigo.

CREATE TABLE IF NOT EXISTS "mentor_blocked_periods" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "mentor_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "start_date" date NOT NULL,
  "end_date" date NOT NULL,
  "reason" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "mentor_blocked_periods_dates" CHECK ("end_date" >= "start_date")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_mentor_blocked_periods_mentor_end"
  ON "mentor_blocked_periods" ("mentor_id", "end_date");
--> statement-breakpoint
-- Sem policies: so o servidor (dono da tabela) le e grava.
ALTER TABLE "mentor_blocked_periods" ENABLE ROW LEVEL SECURITY;
