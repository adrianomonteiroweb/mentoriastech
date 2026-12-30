-- Campos extras configuráveis por tema no wizard de solicitação de mentoria.
-- requires_materials: false = pula a etapa padrão de currículo e links.
-- extras: array JSON de TopicExtra[] definidos pelo admin.
ALTER TABLE public.mentoring_topics
  ADD COLUMN IF NOT EXISTS requires_materials BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS extras JSONB;

-- Temas técnicos do catálogo inicial não exigem materiais por padrão.
UPDATE public.mentoring_topics
  SET requires_materials = FALSE
  WHERE name IN (
    'Programação do Zero e Fundamentos',
    'Desenvolvimento Web na Prática',
    'Desenvolvimento com IA',
    'Inglês para Times Tech (Iniciante)'
  );

-- Respostas dos campos extras do tema, gravadas junto à solicitação.
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS topic_context JSONB;

ALTER TABLE public.booking_drafts
  ADD COLUMN IF NOT EXISTS topic_context JSONB;
