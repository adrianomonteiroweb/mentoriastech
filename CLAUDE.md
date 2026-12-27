# Plataforma MentoriasTech

## Stack

- **Framework**: Next.js 16 (App Router)
- **UI**: React 19, TypeScript 5.7
- **Styling**: Tailwind CSS 3.4, shadcn/ui (Radix UI primitives)
- **Database**: Supabase (PostgreSQL) com Row Level Security
- **Auth**: Supabase Auth (email/senha)
- **File Storage**: Vercel Blob
- **Email**: Nodemailer (SMTP)
- **Package Manager**: pnpm

## Comandos

```bash
pnpm dev          # Dev server com Turbopack
pnpm build        # Build de produção
pnpm lint         # Linting
```

## Estrutura do Projeto

```
app/
  page.tsx                    # Landing page (hero, temas, booking, mentores, produtos, FAQ)
  layout.tsx                  # Root layout (fonts, metadata)
  globals.css                 # Estilos globais
  schedule/page.tsx           # Agenda semanal pública
  acessibilidade/page.tsx     # Recursos de leitura para baixa visão
  grupos/                     # Grupos de conversação: lista e [slug] com o pedido para participar
    eventos/[id]/page.tsx     # Evento e check-in (link enviado no WhatsApp, com login na página)
  minhas-mentorias/
    page.tsx                  # Login do mentorado
    grupos/page.tsx           # Aba Grupos: participações, pedidos e convite do WhatsApp
    historico/page.tsx        # Aba Início: próximas mentorias e histórico
    dados/page.tsx            # Aba Dados: links e currículos do mentorado
    ferramentas/ e demais     # Ferramentas desativadas (redirects no next.config.mjs)
    solicitacao/[id]/page.tsx # Termina uma solicitação não enviada
    recuperar-senha/page.tsx  # Criar ou recuperar senha (envia link)
    redefinir-senha/page.tsx  # Definir a nova senha
  api/
    booking/route.ts          # POST envio final da solicitação gratuita (token do rascunho)
    booking/draft/route.ts    # POST cria/atualiza rascunho (reserva 24h), DELETE descarta
    booking/draft/materials/route.ts # POST currículo e links do rascunho
    groups/[id]/requests/route.ts # POST pedido para participar (cria usuário sem senha)
    minhas-mentorias/groups/[membershipId]/route.ts # DELETE sair do grupo
    minhas-mentorias/group-events/[id]/check-in/route.ts # POST/DELETE check-in do membro
    public/groups/            # API pública de grupos, SEM token (GET, POST, PATCH)
    public/docs/              # Spec OpenAPI (JSON) da API pública de grupos, eventos e locais
    public/group-places/      # Locais dos eventos, SEM token e só leitura (GET)
    public/group-events/      # API pública de eventos, SEM token (GET, POST, PATCH, check-in, cancel)
    minhas-mentorias/login/route.ts           # POST login do mentorado (e-mail e senha)
    minhas-mentorias/forgot-password/route.ts # POST link para criar/redefinir senha
    minhas-mentorias/reset-password/route.ts  # POST grava a nova senha
    auth/callback/route.ts    # Supabase auth callback
    schedule/route.ts         # GET agenda semanal
    topics/route.ts           # GET topics ativos
    content/route.ts          # GET conteúdos publicados
    content/[id]/route.ts     # GET detalhe do conteúdo
    jobs/route.ts             # GET vagas aprovadas, POST criar vaga
    jobs/[id]/route.ts        # PUT editar vaga própria
    profile/route.ts          # GET/PUT perfil do usuário
    profile/resume/route.ts   # POST upload de currículo
    admin/
      stats/route.ts          # GET estatísticas
      slots/route.ts          # GET/POST slots
      slots/[id]/route.ts     # PUT/DELETE slot
      blocked-periods/route.ts # GET/POST dias inteiros bloqueados (um, vários ou período)
      blocked-periods/[id]/route.ts # DELETE bloqueio
      holidays/route.ts       # GET feriados, POST criar feriado (só admin)
      holidays/[id]/route.ts  # DELETE feriado (só admin)
      holidays/[id]/release/route.ts # PUT mentor escolhe atender no feriado
      topics/route.ts         # GET/POST topics
      topics/[id]/route.ts    # PUT/DELETE topic (só admin)
      topics/[id]/selection/route.ts # PUT mentor marca os temas que atende
      bookings/route.ts       # GET bookings com filtros
      bookings/[id]/route.ts  # PUT status (+ Google Calendar)
      bookings/[id]/follow-up/route.ts # GET tudo do Acompanhamento
      bookings/[id]/notes/    # POST registro, PUT/DELETE [noteId]
      mentor-settings/route.ts # GET/PUT etiquetas e checklist do próprio mentor
      jobs/[id]/route.ts      # PUT aprovar/rejeitar vaga
      settings/route.ts       # GET/PUT configurações
      mentees/route.ts        # GET mentorados
      groups/                 # Grupos: criar (só admin), editar e decidir pedidos (responsável)
      groups/places/          # Locais dos eventos presenciais (cadastro só admin)
      groups/[id]/events/     # Eventos: criar, editar, check-in, cancelar e excluir
      content/route.ts        # POST criar conteúdo
      content/[id]/route.ts   # PUT/DELETE conteúdo
      content/upload/route.ts # POST upload arquivo
      content/categories/route.ts # GET/POST categorias
      calendar/auth/route.ts  # GET/POST OAuth Google Calendar
      calendar/route.ts       # POST criar evento
  (auth)/
    login/page.tsx            # Login
    register/page.tsx         # Registro
  (dashboard)/
    layout.tsx                # Auth guard + sidebar
    dashboard/page.tsx        # Redirect por role
    admin/
      page.tsx                # Stats cards
      schedule/page.tsx       # Gerenciar slots e topics
      bookings/page.tsx       # Tabela de bookings
      content/page.tsx        # Gerenciar conteúdos
      jobs/page.tsx           # Aprovar/rejeitar vagas
      mentees/page.tsx        # Lista de mentorados
      groups/                 # Lista de grupos e [id] com pedidos, membros e dados
      settings/page.tsx       # Config PIX + Google Calendar
    mentee/
      page.tsx                # Overview do mentorado
      profile/page.tsx        # Editar perfil
      bookings/page.tsx       # Histórico de mentorias
      bookings/new/page.tsx   # Solicitar mentoria paga
    hr/
      page.tsx                # Overview HR
      jobs/page.tsx           # Vagas publicadas
      jobs/new/page.tsx       # Nova vaga
      mentees/page.tsx        # Buscar mentorados
components/
  booking/                    # Wizard de mentoria (unified-booking-form + steps/) e materiais
  elo-mascot.tsx              # Mascote Elo-27 (poses em public/images/elo)
  landing/                    # Seções da home (temas, produtos, FAQ)
  reading-prefs.tsx           # Painel Aa: tema, tamanho do texto, espaçamento e foco
  site-header.tsx             # Cabeçalho único das páginas públicas
  product-logo.tsx            # Logos da JobsTech e da ArtigosTech
  profile-header.tsx          # Avatar e bio
  social-links.tsx            # Links sociais
  pix-qrcode.tsx              # QR Code PIX para doações
  ui/                         # shadcn/ui components
  dashboard/
    sidebar-nav.tsx           # Sidebar role-based
    dashboard-header.tsx      # Header com título
    profile-form.tsx          # Form de perfil (compartilhado)
    admin/                    # Componentes admin (stats, tables, forms)
      blocked-periods.tsx     # Bloquear dias inteiros em Horários
      holidays.tsx            # Feriados em Horários
      follow-up/              # Acompanhamento da mentoria (histórico, checklist, tarefas, materiais)
    mentee/                   # Componentes mentee (booking history, paid form)
    hr/                       # Componentes HR (job form)
lib/
  products.ts                 # JobsTech e ArtigosTech: nome, texto e endereço
  prefs-script.ts             # Aplica tema e texto antes da primeira pintura
  utils.ts                    # cn() utility
  groups/                     # Grupos: situação, consultas, pedidos, aprovação e e-mails
    settle-events.ts          # Encerra check-in, cria o Meet e avisa, no primeiro acesso após o prazo
    places.ts                 # Locais públicos dos eventos presenciais, em Fortaleza
    public-api-docs.ts        # Spec de /api/public/docs. Mudou a API pública, mude aqui
    public-api.ts             # Limites e formato da API pública (nada privado)
  booking/request-limit.ts    # Limite de solicitações gratuitas
  booking/drafts.ts           # Rascunho, reserva do horário e envio da solicitação
  offline/booking-draft-store.ts # Rascunho no aparelho (IndexedDB)
  follow-up/                  # Etiquetas, registros e tipos do Acompanhamento
  booking/topic-catalog.ts    # Carga inicial dos temas, rotas da triagem e momentos
  whatsapp.ts                 # Formatação de número WhatsApp
  google-calendar.ts          # Google Calendar API (OAuth2, criar/deletar evento)
  types/
    database.ts               # TypeScript types para todas as tabelas
  utils/
    auth.ts                   # getSession, requireAuth, requireRole helpers
    upload.ts                 # uploadFile wrapper (Vercel Blob, 5MB max)
  supabase/
    client.ts                 # Browser client (createBrowserClient)
    server.ts                 # Server client (createServerClient)
    admin.ts                  # Admin client (service role, sem cookies)
supabase/
  schema.sql                  # DDL completo (tabelas, RLS, triggers, seed)
docs/
  FEATURES.md                 # Documentação de funcionalidades
middleware.ts                 # Refresh token + proteção de rotas
```

## Produtos

Vagas e conteúdos públicos ficam na JobsTech (`jobstech.com.br`) e na ArtigosTech (`artigostech.com.br`), que usam este mesmo banco. `/jobs` e `/content` não existem mais aqui e redirecionam para lá (`next.config.mjs`). O painel, as APIs e o esquema do banco continuam neste projeto.

## Convenções

### Código

- **Server Components por padrão**. Usar `"use client"` apenas para componentes interativos
- **API routes para mutations** (POST/PUT/DELETE). Server Components apenas para leitura
- **Supabase client direto** (sem ORM). RLS cuida da autorização no nível do banco
- **Zod** para validação de dados de entrada nas API routes
- **Idioma pt-BR** em toda a UI (textos, mensagens de erro, labels)

### Estilo

- Usar componentes shadcn/ui existentes em `components/ui/` antes de criar novos
- Tailwind CSS para styling — não usar CSS modules ou styled-components
- Identidade igual à da ArtigosTech e da JobsTech. Temas claro, escuro e alto contraste em `app/globals.css`; sem escolha da pessoa, vale o do aparelho
- Cada site é reconhecido por cor de cabeçalho + ícone + nome, nunca só pela cor: MentoriasTech azul-marinho (`navy`), JobsTech azul (`jobstech`), ArtigosTech pêssego (`artigostech`). A barra dos três sites (`components/family-bar.tsx`) existe nos três repositórios e muda junto. O azul `primary` segue sendo a cor de ação em todos
- Cores sempre por token (`primary`, `brand`, `success`, `warning`, `destructive`, `chart-*`, `muted-foreground`). Nada de `amber-500` ou hex nas telas
- Baixa visão: texto com contraste de 4,5:1 ou mais, campo e foco com 3:1, nada abaixo de 14px (`text-xs`), tamanhos em rem, alvo de toque de 44px na área pública, estado nunca só por cor
- Fontes: Atkinson Hyperlegible Next no texto, Bricolage Grotesque nos títulos (`title-display`), Atkinson Hyperlegible Mono em código
- Mascote: Elo-27
- Mobile-first responsive design

### Segurança

- Env vars nunca commitadas — usar `.env.local` (já no `.gitignore`)
- `NEXT_PUBLIC_*` apenas para variáveis seguras para o browser (URL, anon key)
- `SUPABASE_SERVICE_ROLE_KEY` apenas no servidor (API routes)
- Validar inputs em API routes antes de queries ao banco

### Database

- Todas as tabelas devem ter RLS habilitado
- UUIDs como primary keys (gerados pelo Postgres via `gen_random_uuid()`)
- Timestamps com `timestamptz` e default `now()`
- Foreign keys com `ON DELETE CASCADE` quando apropriado

### Variáveis de Ambiente

```
# Supabase
NEXT_PUBLIC_SUPABASE_URL        # URL do projeto Supabase
NEXT_PUBLIC_SUPABASE_ANON_KEY   # Chave anônima (segura para browser)
SUPABASE_SERVICE_ROLE_KEY       # Chave admin (apenas servidor)

# Vercel Blob
BLOB_READ_WRITE_TOKEN           # Token de leitura/escrita

# SMTP (Nodemailer)
SMTP_HOST                       # Servidor SMTP
SMTP_PORT                       # Porta (587 padrão)
SMTP_USER                       # Usuário SMTP
SMTP_PASS                       # Senha SMTP

# Google Calendar (OAuth2)
GOOGLE_CLIENT_ID                # Client ID do Google Cloud
GOOGLE_CLIENT_SECRET            # Client Secret do Google Cloud
GOOGLE_CALENDAR_ID              # Email do calendário (fallback legado do admin)
GOOGLE_REDIRECT_URI             # Opcional, recomendado em produção. URI fixa do callback OAuth,
                                # idêntica à cadastrada no Google Cloud Console (evita redirect_uri_mismatch
                                # atrás de proxy/Vercel). Ex.: https://seu-dominio.com/api/admin/calendar/auth

# Google Gemini (melhoria de currículo com IA + transcrição de mentorias)
GEMINI_API_KEY                  # API key do Google AI Studio (obrigatória p/ a ferramenta)
GEMINI_MODEL                    # Opcional, default gemini-2.5-flash

# Pagar.me (PIX — mentorias pagas)
PAGARME_SECRET_KEY              # Secret key (sk_test_... ou sk_live_...)
PAGARME_BASE_URL                # API URL — teste: https://sdx-api.pagar.me/core/v5 | prod: https://api.pagar.me/core/v5
PAGARME_WEBHOOK_USER            # Usuário Basic Auth do webhook (configurado no dashboard)
PAGARME_WEBHOOK_PASSWORD        # Senha Basic Auth do webhook

# Bot de indicação de vagas (POST público em /api/jobs/share)
JOBS_SHARE_BOT_TOKEN            # Opcional (fallback legado). O token Bearer dos bots é gerenciado em Admin →
                                # Configurações ("Token do bot de vagas", salvo em site_private_settings).
                                # Só é usado enquanto nenhum token tiver sido salvo pelo painel.
JOBS_BOT_PROFILE_ID            # UUID do perfil "bot" (autor das vagas indicadas pelo bot)
CONTENT_BOT_PROFILE_ID          # Opcional. UUID do perfil autor dos conteúdos de POST /api/public/content
                                # (fallback: JOBS_BOT_PROFILE_ID)

# Gravações públicas sem token (/api/public/jobs, content, groups e group-events)
PUBLIC_POST_DAILY_LIMIT         # Opcional. Máx. de POSTs por IP em 24h, por rota (default 500)

# Bot de confirmação de mentorias (GET em /api/bots/scheduled-bookings)
BOOKINGS_BOT_TOKEN              # Opcional (fallback legado). O token Bearer é gerenciado em Admin →
                                # Configurações ("Token do bot de mentorias", salvo em site_private_settings).
                                # Só é usado enquanto nenhum token tiver sido salvo pelo painel.
```

## Roles de Usuário

- **admin**: Acesso total. Role setado manualmente no banco
- **mentee**: Usuário padrão. Pode agendar mentorias, ver conteúdos, postar vagas (com aprovação)
- **hr**: Pode postar vagas sem aprovação, pesquisar mentorados. Atribuído pelo admin

## Fases de Desenvolvimento

1. **Fundação** — Supabase, Auth, fix WhatsApp, PIX QR code (concluída)
2. **Schedule** — Agenda visível, bookings no banco (concluída)
3. **Dashboard + Conteúdos + Vagas + Calendar** — Painel admin/mentee/HR, biblioteca, vagas, Google Calendar, uploads (concluída)
4. **Polish** — Emails, SEO, performance (planejado)

## Desenvolvimento

1. Realize o build após implementações para verificar possíveis pendências de ajustes.
2. Não teste a implementação, isso é uma tarefa minha manual.
