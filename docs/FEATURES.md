# Funcionalidades da Plataforma de Mentoria

## Visao Geral

Plataforma de mentorias em tecnologia. Permite agendamento de mentorias gratuitas e pagas, acesso a conteudos educacionais, curadoria de vagas e perfil do mentorado.

---

## Funcionalidades Implementadas

### Landing Page (Linktree)

- **Status**: Implementado
- Pagina principal com perfil, links sociais e formulario de agendamento
- Links para LinkedIn, WhatsApp e Instagram
- Design responsivo com tema escuro

### Agendamento de Mentoria Gratuita

- **Status**: Implementado
- Formulario com nome, email, WhatsApp, tema e horario
- Slots e topics carregados do banco de dados (com fallback hardcoded)
- Envio de email de notificacao para o mentor via SMTP (Nodemailer)
- Persistencia no banco de dados Supabase com FKs (slot_id, topic_id, session_date)
- Tela de confirmacao apos envio, com envio opcional de materiais de preparacao (ate 24h antes, prazo orientativo)

### Envio de Materiais de Preparacao

- **Status**: Implementado (exibido apos a solicitacao de mentoria gratuita)
- Curriculo (PDF, ate 4 MB) e links de LinkedIn, GitHub e portfolio, todos opcionais
- Vinculado ao perfil do e-mail informado, nao a mentoria: aparece em Minhas Mentorias e em Admin → Mentorados
- `POST /api/booking/materials`, autorizado por token de 2h recebido em `POST /api/booking`
- Como o e-mail nao e verificado nesse momento, nada e sobrescrito: links so preenchem campos vazios e o curriculo so vira padrao se nao houver outro
- Admin → Mentorados → Detalhes lista todos os curriculos do mentorado, com o padrao primeiro
- Depois, o mentorado envia ou altera tudo em Minhas Mentorias

### Acesso a Minhas Mentorias

- **Status**: Implementado
- Login com e-mail e senha (`POST /api/minhas-mentorias/login`), sessao de 7 dias; bloqueio de 15 min apos 10 falhas por e-mail e IP
- Primeiro acesso e recuperacao usam o mesmo fluxo: `/minhas-mentorias/recuperar-senha` envia um link por e-mail (1h, uso unico) para `/minhas-mentorias/redefinir-senha`
- Requer SMTP configurado. Em desenvolvimento, o link tambem e exibido no terminal
- A senha e a mesma do `/login` (`profiles.password_hash`)

### Agenda Semanal Publica

- **Status**: Implementado
- Pagina `/schedule` mostrando agenda da semana com slots e bookings
- Slots disponiveis com link para agendar
- Slots ocupados mostram tema e primeiro nome do mentorado

### Formatacao do Numero WhatsApp

- **Status**: Implementado
- Numeros brasileiros com 10-11 digitos recebem automaticamente o codigo do pais 55
- Aplicado no link do email de notificacao

### QR Code PIX para Doacoes

- **Status**: Implementado
- QR Code gerado automaticamente a partir da chave PIX (CPF)
- Formato EMV padrao do Banco Central
- Botao para copiar codigo PIX (Copia e Cola)
- Exibido nas paginas de conteudos e vagas

### Autenticacao

- **Status**: Implementado
- Login com email e senha (Supabase Auth)
- Registro de novos mentorados
- Middleware de protecao de rotas do dashboard
- Criacao automatica de perfil ao registrar (trigger)

### Banco de Dados

- **Status**: Implementado
- Supabase (PostgreSQL) com Row Level Security
- 9 tabelas: profiles, mentoring_slots, mentoring_topics, bookings, payments, content_categories, content_items, jobs, site_settings
- Triggers para auto-criacao de perfis e atualizacao de timestamps
- Seeds com slots e topics iniciais

### Dashboard Admin

- **Status**: Implementado
- Visao geral com cards de estatisticas (bookings, mentees, vagas, conteudos)
- Gerenciamento de slots e topics (CRUD)
- Tabela de bookings com filtros e acoes de status (confirmar, solicitar pagamento, agendar, concluir, cancelar)
- Gerenciamento de conteudos (upload PDF, YouTube, artigos)
- Fila de aprovacao de vagas
- Lista de mentorados com busca
- Configuracoes (PIX, Google Calendar OAuth)
- Processos seletivos: cadastro por empresa/posicao, selecao de mentorados participantes,
  pontuacao (0-100) com ranking automatico, e visualizacao de historico de mentorias,
  curriculo, LinkedIn e portfolio de cada candidato

### Dashboard Mentee

- **Status**: Implementado
- Overview com proximos bookings
- Edicao de perfil (nome, email, WhatsApp, LinkedIn, upload de curriculo)
- Historico de mentorias
- Solicitacao de mentoria paga/privada com QR Code PIX

### Dashboard HR

- **Status**: Implementado
- Overview de vagas publicadas
- Publicacao de vagas (auto-aprovadas) com link direto para LinkedIn/site (application_url)
- Busca de mentorados

### Biblioteca de Conteudos

- **Status**: Implementado
- Pagina publica `/content` com filtro por categoria
- Detalhe do conteudo: download PDF, embed YouTube, artigo renderizado
- Upload de PDFs pelo admin (Vercel Blob, max 5MB)
- Categorias gerenciaveis pelo admin

### curadoria de Vagas

- **Status**: Implementado
- Pagina publica `/jobs` com vagas aprovadas
- Botao "Candidatar-se" abre link direto (LinkedIn/site da empresa)
- Mentorados podem postar vagas (pendente aprovacao)
- HR/admin: vagas auto-aprovadas
- Cards com empresa, localizacao, tipo (remoto/hibrido/presencial), salario

### `GET /api/public/bookings` (agendamentos nao concluidos)

- Sem token. Filtros opcionais: `mentor_id`, `status`, `date_from`/`date_to` (`YYYY-MM-DD`), `page`, `page_size` (max 100)
- Cada item: `id`, `status`, `booking_type`, `session_date`, `start_time`, `notes`, `google_meet_url`, `created_at`, `topic` (`{ id, name }` ou `null`), `mentee_name` e `mentor` — o mentor com quem o mentorado pediu a mentoria: `{ id, name }` ou `null`. Email/WhatsApp do mentor nao sao expostos
- Resposta: `{ data: [...], total, page, page_size }`

### Endpoints publicos de publicacao (automacao externa)

- **Status**: Implementado
- POST **sem token** para uma automacao externa publicar vagas e conteudos. Publicam **direto**: vaga entra `approved`, conteudo entra `is_published = true`
- Chamadas servidor→servidor (sem `Origin`/`Sec-Fetch-Site: cross-site`); o middleware bloqueia POST cross-site vindos de navegador
- Mitigacoes comuns: corpo maximo 32 KB (`413`), rate limit por IP em 24h via `page_events` (teto `PUBLIC_POST_DAILY_LIMIT`, default 500 → `429`), dedupe por URL (`409`), JSON malformado/schema invalido (`400`), perfil bot ausente (`500`)

#### `POST /api/public/jobs`

- Mesmo contrato estrito (`.strict()`) do bot de `/api/jobs/share` (`jobShareSchema` em `lib/job-validation.ts`); campo desconhecido → `400`
- Autor: `JOBS_BOT_PROFILE_ID` (obrigatoria → `500` se ausente). `status = approved`, `approved_at = now()`, `approved_by = null`
- Mesmo enriquecimento do `jobs/share` (`lib/jobs/create-shared-job.ts`): empresa, stacks, localidade, area/nivel/inclusao inferidos
- Dedupe por `application_url` → `409`
- `201` → `{ "data": Job }`

| Campo | Tipo | Obrigatorio |
|---|---|---|
| `title` | string 3–200 | sim |
| `application_url` | URL http/https | sim |
| `recommendation_note` | string 10–2000 | sim |
| `company` | string ≤150 | nao |
| `company_url` | URL http/https (LinkedIn da empresa) | nao |
| `description` | string ≤10000 | nao |
| `location`, `city`, `region`, `country` | string | nao |
| `country_code` | 2 letras (ISO) | nao |
| `stack_tags` | string[] (≤30) | nao |
| `job_type` | `remote` \| `hybrid` \| `onsite` | nao |
| `level` | `internship` \| `junior` \| `mid` \| `senior` \| `staff` \| `senior_staff` \| `principal` \| `distinguished` | nao (inferido do titulo) |
| `category` | categoria legada de vaga | nao |
| `salary_range` | string ≤200 | nao |
| `required_language` / `language_level` | string / `a1`..`c2`, `basic`..`fluent` | nao |
| `is_international` | boolean (default false) | nao |
| `active_hours` | horas desde a publicacao na origem (default 0) | nao |

```json
{
  "title": "Desenvolvedor Backend Node.js",
  "application_url": "https://empresa.com/vagas/123",
  "recommendation_note": "Vaga remota com bom processo seletivo.",
  "company": "Empresa X",
  "stack_tags": ["node", "postgres"],
  "job_type": "remote"
}
```

#### `POST /api/public/content`

- Autor: `CONTENT_BOT_PROFILE_ID` ou, na falta, `JOBS_BOT_PROFILE_ID` (`500` se nenhuma). `is_published = true`
- Dedupe por `url` → `409`
- `201` → `{ "data": ContentItem }`

| Campo | Tipo | Obrigatorio |
|---|---|---|
| `title` | string 2–200 | sim |
| `description` | string ≤2000 | nao |
| `content_type` | `article` \| `video` \| `link` \| `pdf` | sim |
| `url` | URL http/https | sim, exceto `article` |
| `article_body` | string (markdown) ≤20000 | sim para `article` |
| `links` | `[{ "url": http/https, "label": string }]` (≤20) | nao |
| `category_id` | uuid de categoria existente | um dos dois |
| `category` | nome (sem diferenciar maiusculas) ou slug de categoria existente | um dos dois |

- Categoria inexistente → `400` (o endpoint nao cria categorias). Campo desconhecido → `400`

```json
{
  "title": "Como montar um portfolio",
  "content_type": "video",
  "url": "https://www.youtube.com/watch?v=abc123",
  "category": "carreira"
}
```

### Upload de Arquivos

- **Status**: Implementado
- Vercel Blob para armazenamento
- Validacao de tamanho (max 5MB) e tipo MIME
- Upload de curriculos (PDF) e conteudos

### Google Calendar

- **Status**: Implementado
- Integracao via OAuth2 (googleapis)
- Fluxo de consentimento na pagina de configuracoes do admin
- Criacao automatica de eventos com Google Meet ao agendar mentoria paga
- Timezone America/Fortaleza, lembretes por email

---

## Funcionalidades Planejadas

### Fase 4: Polish

#### Melhorias Gerais

- **Status**: Planejado
- Emails de confirmacao de booking, lembrete de pagamento, aprovacao de vagas
- SEO e metadata dinamica para paginas de conteudo e vagas
- Indices de banco de dados para queries comuns
- Auditoria de responsividade

---

## Roles de Usuario

| Role       | Descricao     | Permissoes                                                                              |
| ---------- | ------------- | --------------------------------------------------------------------------------------- |
| **admin**  | Administrador | Acesso total: gerenciar schedule, bookings, conteudos, vagas, mentorados, configuracoes |
| **mentee** | Mentorado     | Agendar mentorias, ver conteudos, postar vagas (com aprovacao), completar perfil        |
| **hr**     | RH / Gestor   | Postar vagas sem aprovacao, pesquisar mentorados, ver historico de mentorias            |

---

## Temas de Mentoria

### Gratuitos

1. Programacao para outras profissoes
2. Carreira em programacao
3. Preparacao para entrevistas
4. Busca de oportunidades
5. Desenvolvimento Web
6. Automacoes RPA

### Pagos

7. Acompanhamento de processo seletivo
8. Projetos pessoais
9. Aulas de RPA
10. Aulas de Next.js

---

## Horarios Disponiveis (Mentoria Gratuita)

| Dia         | Horario |
| ----------- | ------- |
| Sexta-feira | 20:00   |
| Sabado      | 09:00   |
| Sabado      | 14:00   |
| Domingo     | 09:00   |
| Domingo     | 14:00   |

---

## Integracoes

| Servico             | Uso                                                                | Status       |
| ------------------- | ------------------------------------------------------------------ | ------------ |
| Supabase            | Banco de dados + Auth                                              | Implementado |
| Vercel Blob         | Armazenamento de arquivos (curriculos, PDFs)                       | Implementado |
| Nodemailer (SMTP)   | Envio de emails de notificacao                                     | Implementado |
| Google Calendar API | Agendamento automatico de mentorias pagas                          | Implementado |
| PIX (Banco Central) | QR Code para doacoes e pagamentos manuais                          | Implementado |
| Pagar.me (PIX)      | Pagamento de mentorias pagas via PIX inline (Orders API + webhook) | Implementado |

---

## Testes

### Infraestrutura

- **Framework**: Vitest v2.1.9 com ambiente jsdom
- **Bibliotecas**: @testing-library/react, @testing-library/user-event, @testing-library/jest-dom
- **Diretorio**: `__tests__/` (components, api, integration, lib)
- **Comandos**:
  - `pnpm test` — executa todos os testes (single run)
  - `pnpm run test:watch` — modo watch

### Cobertura de Testes

| Arquivo                                     | Escopo                                                                              | Testes  |
| ------------------------------------------- | ----------------------------------------------------------------------------------- | ------- |
| **Componentes**                             |                                                                                     |         |
| `components/type-step.test.tsx`             | Selecao de tipo de mentoria (free/paid/private)                                     | 6       |
| `components/topic-step.test.tsx`            | Filtragem e selecao de temas                                                        | 9       |
| `components/datetime-step.test.tsx`         | Slots free/paid, disponibilidade, scarcity badge                                    | 10      |
| `components/contact-step.test.tsx`          | Campos obrigatorios, banner autenticado, notes paid-only                            | 13      |
| `components/review-step.test.tsx`           | Revisao free (PIX doacao) e paid (R$50, pagamento)                                  | 11      |
| `components/payment-step.test.tsx`          | Estados: creating, awaiting (QR/timer), succeeded, failed, expired                  | 13      |
| `components/booking-success.test.tsx`       | Mensagem free vs paid, reset                                                        | 6       |
| `components/booking-stepper.test.tsx`       | Barra de progresso, step indicators                                                 | 5       |
| `components/step-navigation.test.tsx`       | Botoes Voltar/Proximo, estados disabled                                             | 8       |
| **API Routes**                              |                                                                                     |         |
| `api/booking.test.ts`                       | POST /api/booking: validacao, Supabase insert, email SMTP                           | 13      |
| `api/payment-create-intent.test.ts`         | POST /api/payment/create-intent: validacao Zod, Stripe PaymentIntent                | 9       |
| `api/payment-webhook.test.ts`               | POST /api/payment/webhook: assinatura, booking+payment insert, email [PAGO]         | 11      |
| `api/admin-bookings.test.ts`                | PUT /api/admin/bookings/[id]: auth, status flow, Google Calendar, emails por status | 18      |
| `api/admin-calendar.test.ts`                | Calendar auth (OAuth consent/tokens), criar evento, validacao                       | 14      |
| **Integracao**                              |                                                                                     |         |
| `integration/unified-booking-form.test.tsx` | Fluxo completo: free (5 steps) e paid (6 steps), fallback, erro                     | 8       |
| `integration/booking-lifecycle.test.ts`     | Ciclo de vida completo: free e paid (booking → confirm → schedule → complete)       | 8       |
| **Lib**                                     |                                                                                     |         |
| `lib/booking-reducer.test.ts`               | Reducer: todas as actions, step config, reset                                       | 19      |
| `lib/rrule-utils.test.ts`                   | RRule: construcao e expansao de datas recorrentes                                   | 15      |
| `lib/email-templates.test.ts`               | Todos os templates: mentor, confirmed, payment, scheduled, completed, cancelled     | 33      |
| `lib/google-calendar.test.ts`               | OAuth, createCalendarEvent (attendees, timezone, Meet), deleteCalendarEvent         | 22      |
| **Total**                                   |                                                                                     | **251** |

### Estrategia de Mocking

| Dependencia                               | Abordagem                                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| Supabase (server/admin/client)            | `vi.mock` com fake `from().insert()`, `auth.getUser()`, chains encadeados          |
| Stripe (`@/lib/stripe`)                   | `vi.hoisted` + `vi.mock` para `paymentIntents.create`, `webhooks.constructEvent`   |
| Stripe JS (`@stripe/stripe-js`)           | Mock de `loadStripe` com `confirmPixPayment`, `retrievePaymentIntent`              |
| Nodemailer                                | Mock de `createTransport` → `{ verify, sendMail }`                                 |
| Email templates                           | Mock de todas as funcoes: `newBookingToMentorEmail`, `bookingConfirmedEmail`, etc. |
| Google Calendar (`googleapis`)            | Mock de `google.auth.OAuth2`, `google.calendar` → `events.insert/delete`           |
| Google Calendar (`@/lib/google-calendar`) | Mock de `createCalendarEvent`, `getConsentUrl`, `exchangeCodeForTokens`            |
| Auth (`@/lib/utils/auth`)                 | Mock de `requireRole` para simular admin/nao-autenticado/forbidden                 |
| PixQrCode                                 | Mock de componente para evitar dependencia de canvas                               |
| fetch (global)                            | Mock por URL para schedule, topics, booking, payment APIs                          |

### Fluxo de Agendamento Gratuito (Testado)

```
Passo 1: Tipo → Seleciona "Mentoria Gratuita"
Passo 2: Tema → Seleciona topic (category: free), auto-avanca
Passo 3: Data e horario → Seleciona slot disponivel (slotType: free)
Passo 4: Seus dados → Preenche nome, email, WhatsApp
Passo 5: Confirmacao → Revisao + QR PIX doacao + "Solicitar mentoria"
         → POST /api/booking (guest_name, guest_email, booking_type: free)
         → Email SMTP para mentor
         → Tela de sucesso + envio opcional de materiais

Ciclo de vida (admin):
  → PUT status=confirmed → Email confirmacao para mentorado
  → PUT status=scheduled → Google Calendar event criado + email agendamento
  → PUT status=completed → Email conclusao
```

### Fluxo de Agendamento Pago (Testado)

```
Passo 1: Tipo → Seleciona "Mentoria Paga"
Passo 2: Tema → Seleciona topic (category: paid), auto-avanca
Passo 3: Data e horario → Seleciona slot disponivel (slotType: paid)
Passo 4: Seus dados → Preenche nome, email, WhatsApp, observacoes (opcional)
Passo 5: Revisao → Mostra R$50,00 + "Ir para pagamento"
Passo 6: Pagamento → POST /api/payment/create-intent (Stripe PIX)
         → Stripe confirmPixPayment → QR Code PIX (30min timeout)
         → Polling a cada 5s para confirmacao
         → Webhook /api/payment/webhook cria booking (status: paid) + payment
         → Email [PAGO] para mentor
         → Tela de sucesso

Ciclo de vida (admin):
  → PUT status=scheduled → Google Calendar event criado (com Google Meet)
  → PUT status=completed → Email conclusao
  → PUT status=cancelled → Email cancelamento
```

### Integracoes Externas Testadas

| Integracao            | O que e testado                                                                                                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Google Calendar**   | OAuth consent URL, troca de code por tokens, criacao de evento (timezone America/Fortaleza, Google Meet, attendees, reminders), delecao de evento, fallback sem refresh_token             |
| **Stripe (PIX)**      | Criacao de PaymentIntent (R$50, currency brl, metodo pix, 30min expiracao), validacao de webhook signature, criacao de booking+payment no succeeded, tratamento de payment_failed         |
| **SMTP (Nodemailer)** | Envio de email ao mentor (nova solicitacao), emails de status ao mentorado (confirmado, pagamento pendente com PIX, agendado, concluido, cancelado), fallback quando SMTP nao configurado |
| **Supabase**          | Insert de bookings (free/paid), insert de payments, update de status, upsert de site_settings, queries com joins (profiles, mentoring_topics)                                             |
