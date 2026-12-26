-- Eventos dos grupos e check-in dos membros.
-- Aplicar com: pnpm db:apply:group-events (depois de db:apply:community-groups)
-- Idempotente. Precisa rodar ANTES do deploy. Nao muda nada para o codigo antigo.

CREATE TABLE IF NOT EXISTS "group_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "group_id" uuid NOT NULL REFERENCES "community_groups"("id") ON DELETE CASCADE,
  "series_id" uuid,
  "title" text NOT NULL,
  "description" text,
  "format" text NOT NULL,
  "starts_at" timestamptz NOT NULL,
  "duration_minutes" integer NOT NULL,
  "min_participants" integer NOT NULL,
  "max_participants" integer NOT NULL,
  "checkin_opens_at" timestamptz NOT NULL,
  "checkin_closes_at" timestamptz NOT NULL,
  "neighborhood" text,
  "address" text,
  "meeting_url" text,
  "calendar_event_id" text,
  "calendar_owner_id" uuid REFERENCES "profiles"("id") ON DELETE SET NULL,
  "meeting_claimed_at" timestamptz,
  "cancelled_at" timestamptz,
  "cancel_reason" text,
  "finalized_at" timestamptz,
  "notified_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "group_events_format" CHECK ("format" IN ('online', 'in_person')),
  CONSTRAINT "group_events_duration" CHECK ("duration_minutes" > 0),
  CONSTRAINT "group_events_participants"
    CHECK ("min_participants" > 0 AND "max_participants" >= "min_participants"),
  CONSTRAINT "group_events_checkin_window" CHECK ("checkin_closes_at" >= "checkin_opens_at")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_group_events_group_starts" ON "group_events" ("group_id", "starts_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "group_event_checkins" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "event_id" uuid NOT NULL REFERENCES "group_events"("id") ON DELETE CASCADE,
  "profile_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "source" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "group_event_checkins_source" CHECK ("source" IN ('member', 'admin'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "group_event_checkins_event_profile_unique"
  ON "group_event_checkins" ("event_id", "profile_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_group_event_checkins_profile" ON "group_event_checkins" ("profile_id");
--> statement-breakpoint
-- Sem policies: so o servidor (dono das tabelas) le e grava.
ALTER TABLE "group_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "group_event_checkins" ENABLE ROW LEVEL SECURITY;
