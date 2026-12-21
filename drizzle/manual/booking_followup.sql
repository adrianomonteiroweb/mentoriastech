-- Limite de solicitacoes, rascunhos de solicitacao e Acompanhamento do mentor.
-- Aplicar com: pnpm db:apply:booking-followup
-- Idempotente. Precisa rodar ANTES do deploy: o codigo novo cita estas colunas e tabelas.

-- Preenchida so quando o proprio mentorado solicita (e o que conta no limite mensal).
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "requested_at" timestamptz;
--> statement-breakpoint
UPDATE "bookings" SET "requested_at" = "created_at"
WHERE "requested_at" IS NULL
  AND "booking_type" = 'free'
  AND "guest_email" IS NOT NULL
  AND "notes" LIKE 'Tema:%';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "booking_drafts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "profile_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "email" text NOT NULL,
  "answers" jsonb NOT NULL,
  "mentor_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "session_date" date,
  "start_time" time,
  "resume_id" uuid REFERENCES "opportunity_resumes"("id") ON DELETE SET NULL,
  "linkedin_url" text,
  "github_url" text,
  "portfolio_url" text,
  "hold_until" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_booking_drafts_profile" ON "booking_drafts" ("profile_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_booking_drafts_hold" ON "booking_drafts" ("session_date", "hold_until");
--> statement-breakpoint
ALTER TABLE "booking_drafts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "booking_notes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "booking_id" uuid NOT NULL REFERENCES "bookings"("id") ON DELETE CASCADE,
  "author_id" uuid REFERENCES "profiles"("id") ON DELETE SET NULL,
  "tag_id" text NOT NULL,
  "tag_label" text NOT NULL,
  "content" text NOT NULL,
  "is_private" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_booking_notes_booking" ON "booking_notes" ("booking_id", "created_at");
--> statement-breakpoint
ALTER TABLE "booking_notes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "booking_tasks" ADD COLUMN IF NOT EXISTS "assignee" text NOT NULL DEFAULT 'mentee';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mentor_settings" (
  "mentor_id" uuid PRIMARY KEY REFERENCES "profiles"("id") ON DELETE CASCADE,
  "note_tags" jsonb,
  "checklist" jsonb,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "mentor_settings" ENABLE ROW LEVEL SECURITY;
