-- Locais dos eventos presenciais dos grupos, sempre em Fortaleza, CE.
-- Aplicar com: pnpm db:apply:group-places (depois de db:apply:group-events)
-- Idempotente. Precisa rodar ANTES do deploy.

CREATE TABLE IF NOT EXISTS "group_places" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" text NOT NULL,
  "meeting_point" text,
  "address" text NOT NULL,
  "neighborhood" text NOT NULL,
  "map_url" text,
  "archived_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
-- Sem policies: so o servidor (dono das tabelas) le e grava.
ALTER TABLE "group_places" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "group_events"
  ADD COLUMN IF NOT EXISTS "place_id" uuid REFERENCES "group_places"("id") ON DELETE RESTRICT;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_group_events_place" ON "group_events" ("place_id");
--> statement-breakpoint
-- Enderecos digitados no evento viram locais cadastrados, e as colunas antigas saem.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'group_events' AND column_name = 'address'
  ) THEN
    INSERT INTO "group_places" ("name", "address", "neighborhood")
    SELECT DISTINCT "address", "address", "neighborhood"
    FROM "group_events"
    WHERE "place_id" IS NULL AND "address" IS NOT NULL AND "neighborhood" IS NOT NULL;

    UPDATE "group_events" e
    SET "place_id" = (
      SELECT p."id" FROM "group_places" p
      WHERE p."address" = e."address" AND p."neighborhood" = e."neighborhood"
      ORDER BY p."created_at" LIMIT 1
    )
    WHERE e."place_id" IS NULL AND e."address" IS NOT NULL;

    ALTER TABLE "group_events" DROP COLUMN "address";
    ALTER TABLE "group_events" DROP COLUMN IF EXISTS "neighborhood";
  END IF;
END $$;
