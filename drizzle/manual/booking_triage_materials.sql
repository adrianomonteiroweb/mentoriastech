-- Triagem (momento e objetivo) e materiais de preparacao por mentoria.
-- Aplicar com: pnpm db:apply:booking-triage
-- Idempotente. Precisa rodar ANTES do deploy: o INSERT em bookings cita estas colunas.

ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "mentee_stage" text;
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "mentee_goal" text;
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "linkedin_url" text;
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "github_url" text;
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "portfolio_url" text;
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "resume_id" uuid
  REFERENCES "opportunity_resumes"("id") ON DELETE SET NULL;
