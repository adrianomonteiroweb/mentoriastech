-- Temas de mentoria viram um catalogo do admin; cada mentor so marca quais atende.
-- Aplicar com: pnpm db:apply:mentor-topics
-- Idempotente. Precisa rodar ANTES do deploy. Nao muda nada para o codigo antigo.

-- Coluna legada: antes cada tema pertencia a um mentor. Temas novos ficam sem dono.
ALTER TABLE "mentoring_topics" ALTER COLUMN "mentor_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "mentoring_topics" ADD COLUMN IF NOT EXISTS "track" text;
--> statement-breakpoint
ALTER TABLE "mentoring_topics" ADD COLUMN IF NOT EXISTS "archived_at" timestamptz;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mentor_topics" (
  "mentor_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "topic_id" uuid NOT NULL REFERENCES "mentoring_topics"("id") ON DELETE CASCADE,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("mentor_id", "topic_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_mentor_topics_topic" ON "mentor_topics" ("topic_id");
--> statement-breakpoint
-- So na primeira vez: mantem no ar os temas ativos, com os mentores de hoje.
INSERT INTO "mentor_topics" ("mentor_id", "topic_id")
SELECT "mentor_id", "id" FROM "mentoring_topics"
WHERE "is_active" AND "mentor_id" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "mentor_topics");
