-- Feriados do admin, que valem para todos os mentores, e as datas que cada mentor liberou.
-- Aplicar com: pnpm db:apply:holidays
-- Idempotente. Precisa rodar ANTES do deploy. Nao muda nada para o codigo antigo.

CREATE TABLE IF NOT EXISTS "holidays" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" text NOT NULL,
  "date" date NOT NULL,
  "repeats_yearly" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "holidays_date_unique" ON "holidays" ("date");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mentor_holiday_releases" (
  "holiday_id" uuid NOT NULL REFERENCES "holidays"("id") ON DELETE CASCADE,
  "mentor_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "date" date NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("holiday_id", "mentor_id", "date")
);
--> statement-breakpoint
-- Sem policies: so o servidor (dono das tabelas) le e grava.
ALTER TABLE "holidays" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "mentor_holiday_releases" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
-- So com a tabela vazia, para nao recriar o que o admin remover.
INSERT INTO "holidays" ("name", "date", "repeats_yearly")
SELECT * FROM (VALUES
  ('Véspera de Natal', DATE '2026-12-24', true),
  ('Natal', DATE '2026-12-25', true),
  ('Véspera de Ano-Novo', DATE '2026-12-31', true),
  ('Ano-Novo', DATE '2027-01-01', true)
) AS "initial" ("name", "date", "repeats_yearly")
WHERE NOT EXISTS (SELECT 1 FROM "holidays");
