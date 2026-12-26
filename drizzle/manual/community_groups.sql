-- Grupos de conversação e os pedidos para participar.
-- Aplicar com: pnpm db:apply:community-groups
-- Idempotente. Precisa rodar ANTES do deploy. Nao muda nada para o codigo antigo.

CREATE TABLE IF NOT EXISTS "community_groups" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "slug" text NOT NULL,
  "name" text NOT NULL,
  "language" text,
  "description" text NOT NULL,
  "max_members" integer NOT NULL,
  "status" text NOT NULL DEFAULT 'draft',
  "whatsapp_invite_url" text,
  "responsible_id" uuid REFERENCES "profiles"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "community_groups_max_members" CHECK ("max_members" > 0),
  CONSTRAINT "community_groups_status" CHECK ("status" IN ('draft', 'open', 'closed', 'archived'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "community_groups_slug_unique" ON "community_groups" ("slug");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "group_memberships" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "group_id" uuid NOT NULL REFERENCES "community_groups"("id") ON DELETE CASCADE,
  "profile_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "whatsapp" text NOT NULL,
  "level" text NOT NULL,
  "format" text NOT NULL,
  "periods" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "message" text,
  "status" text NOT NULL DEFAULT 'pending',
  "requested_at" timestamptz NOT NULL DEFAULT now(),
  "decided_by" uuid REFERENCES "profiles"("id") ON DELETE SET NULL,
  "decided_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "group_memberships_status"
    CHECK ("status" IN ('pending', 'approved', 'rejected', 'left', 'removed'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "group_memberships_group_profile_unique"
  ON "group_memberships" ("group_id", "profile_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_group_memberships_profile" ON "group_memberships" ("profile_id");
--> statement-breakpoint
-- Sem policies: so o servidor (dono das tabelas) le e grava.
ALTER TABLE "community_groups" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "group_memberships" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
-- Rascunhos para o admin revisar e abrir. So com a tabela vazia.
INSERT INTO "community_groups" ("slug", "name", "language", "description", "max_members")
SELECT * FROM (VALUES
  ('ingles', 'Conversação em inglês', 'en', 'Pratique inglês conversando com outras pessoas, em um ambiente acolhedor e sem medo de errar.', 20),
  ('frances', 'Conversação em francês', 'fr', 'Pratique francês conversando com outras pessoas, em um ambiente acolhedor e sem medo de errar.', 20),
  ('espanhol', 'Conversação em espanhol', 'es', 'Pratique espanhol conversando com outras pessoas, em um ambiente acolhedor e sem medo de errar.', 20)
) AS "initial" ("slug", "name", "language", "description", "max_members")
WHERE NOT EXISTS (SELECT 1 FROM "community_groups");
