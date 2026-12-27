# Funcionalidades da Plataforma de Mentoria

## Visao Geral

Plataforma de mentorias em tecnologia. Permite agendamento de mentorias gratuitas e pagas, acesso a conteudos educacionais, curadoria de vagas e perfil do mentorado.

---

## Funcionalidades Implementadas

### Landing Page

- **Status**: Implementado
- Ordem: hero, temas, agendamento (`#booking`), mentores, grupos (`#grupos`), produtos (`#produtos`), FAQ
- Temas (`#temas`): so aparecem os ativos, com frente definida e marcados por ao menos um mentor. Cada card abre o wizard no tema (`/?tema=<slug ou id>#booking`); cada mentor, filtrado por ele (`/?mentor=<id>#booking`)
- FAQ com dados estruturados `FAQPage`
- Mascote Elo-27: componente `components/elo-mascot.tsx`, imagens em `public/images/elo/` geradas por `scripts/build-elo-mascot.cjs`

### Acessibilidade e Leitura

- **Status**: Implementado (`components/reading-prefs.tsx`, `lib/prefs-script.ts`)
- Botao Aa em todos os cabecalhos: texto ate 200%, temas claro, escuro e alto contraste, espacamento confortavel e modo foco. Fica salvo no aparelho (`mt-reading-prefs`)
- Sem escolha, segue o aparelho, inclusive a preferencia por mais contraste. A escolha do seletor antigo (`mentoriastech-theme`) e respeitada
- Pagina `/acessibilidade` explica os recursos

### Produtos: JobsTech e ArtigosTech

- **Status**: Implementado (`lib/products.ts`)
- Apresentados na home, no cabecalho, no rodape e no Sobre
- `/jobs`, `/jobs/[id]`, `/jobs/insights`, `/content` e `/content/[id]` redirecionam para os novos sites
- Encerrados com as paginas: indicar vaga, sugerir conteudo, avaliar empresa, cruzar curriculo com vagas e a exibicao de anuncios

### Agendamento de Mentoria Gratuita

- **Status**: Implementado
- Wizard: Foco → Tema → Mentor (so se o tema tiver mais de um) → Seu momento → Data e horario → Seus dados → Materiais → Confirmacao
- Foco reduz os temas a rota escolhida; "travado" pre-seleciona o SOS. Sempre ha "Ver todos os temas"
- A rota de cada tema vem da frente (`track`) escolhida pelo admin. Icone proprio e sugestoes de quem esta "travado" ainda sao reconhecidos pelo nome em `lib/booking/topic-catalog.ts`: renomear um dos 8 temas iniciais o tira dessas sugestoes
- Momento e objetivo ficam em `bookings.mentee_stage` e `bookings.mentee_goal` e vao no e-mail ao mentor
- Gratuitas duram 30 min no Google Calendar (`lib/booking/session-duration.ts`); pagas, 60
- Mentorias pagas aparecem no mesmo wizard, abaixo das gratuitas, sem a etapa de momento

### Grupos de Conversacao

- **Status**: Entregas 1 e 2 de 3 (`lib/groups/`). Faltam presenca real, lista de espera e indicadores (entrega 3)
- Migracao: `pnpm db:apply:community-groups`, antes do deploy. Cria ingles, frances e espanhol como rascunho; o admin revisa e abre em `/admin/groups`
- Publico: secao na home, `/grupos` e `/grupos/[slug]`. O convite do WhatsApp e os dados de membros nunca saem nas consultas publicas
- Situacao: "Aberto" com as vagas livres ou "Fechado" com o motivo (vagas preenchidas ou pedidos pausados)
- O pedido cria o usuario sem senha e nao altera um cadastro existente. A resposta e a mesma para e-mail novo ou ja cadastrado
- Aprovacao: quem nao tem senha recebe link de uso unico, valido por 7 dias; quem tem recebe o link para entrar. O maximo de membros e garantido no banco (`lib/groups/memberships.ts`)
- O mentor responsavel ve e altera so os proprios grupos; criar, abrir, fechar e excluir grupo e trocar responsavel e so do admin. Excluir apaga pedidos, membros, eventos e check-ins, sem volta; as contas continuam. Decisoes ficam em `audit_logs`
- Membro: aba Grupos em Minhas Mentorias, com o convite do WhatsApp e a opcao de sair

### Eventos dos Grupos

- **Status**: Implementado (`group_events`, `group_event_checkins`). Evento e atividade sao a mesma coisa
- Migracao: `pnpm db:apply:group-events`, depois de `db:apply:community-groups` e antes do deploy
- Situacao calculada em `lib/groups/event-status.ts`: "A confirmar", "Confirmado" (atingiu o minimo, padrao 3), "Cancelado" ou "Realizado"
- Check-in abre 24h antes e encerra 1h antes, no horario de Fortaleza. O painel e a API podem abrir ou encerrar antes. Maximo e prazo sao garantidos no banco
- Repeticao: ate 12 semanas, cada data independente. As repeticoes em feriado sao puladas
- Encerramento sem tarefa agendada (`lib/groups/settle-events.ts`): o primeiro acesso depois do prazo grava o resultado, cria o Meet e envia os e-mails, uma unica vez. Sem acesso, espera
- Meet na agenda do responsavel ou, se falhar, na do admin. Link so para quem fez check-in, depois do encerramento
- Mudar data, horario ou modalidade zera os check-ins e avisa. Depois do encerramento, so textos e local mudam
- Local (`group_places`, `lib/groups/places.ts`): o admin cadastra em `/admin/groups` o lugar, o ponto de encontro (ex.: praca de alimentacao), o endereco, o bairro e o mapa. **Tudo publico**, sempre em Fortaleza. Migracao: `pnpm db:apply:group-places`, depois de `db:apply:group-events`
- Sem local, o presencial fica "local a definir": ninguem faz check-in e, 1h antes, ele e cancelado. Trocar ou corrigir o local mantem os check-ins e avisa. Local ja usado so pode ser arquivado
- Painel: aba Eventos em `/admin/groups/[id]`, com mensagem pronta para o WhatsApp, check-in por um membro, cancelar e excluir

### API Publica de Grupos e Eventos

- **Sem token**, por decisao do dono. Limite por IP (`PUBLIC_POST_DAILY_LIMIT`), 32 KB por envio e registro em `audit_logs`
- Nunca devolve nomes, contatos, convite do WhatsApp, link da reuniao. Recusa esses campos e textos com links. Nao exclui, nao aprova pedidos e nao faz check-in por alguem
- `GET /api/public/docs`: spec em JSON (OpenAPI 3.1) com rotas, campos, exemplos, limites e erros (`lib/groups/public-api-docs.ts`)
- `GET /api/public/groups`, `GET /api/public/groups/{id ou slug}`
- `POST /api/public/groups`: `name`, `description`, `max_members`, `language` (`en`, `fr`, `es`), `status` (padrao `draft`)
- `PATCH /api/public/groups/{id ou slug}`: qualquer campo acima. `status`: `open`, `closed`, `draft`, `archived`
- `GET /api/public/group-events?group_id=&status=`, `GET /api/public/group-events/{id}`: eventos que ainda nao terminaram; `status`: `pending`, `confirmed`, `cancelled`, `done`
- `GET /api/public/group-places`: locais ativos, para obter o `place_id`. O cadastro e so pelo painel
- `POST /api/public/group-events`: exemplo abaixo. `PATCH /api/public/group-events/{id}`: os mesmos campos, menos `group_id` e `repeat_weeks`
- `POST /api/public/group-events/{id}/check-in/open` e `/close`; `POST /api/public/group-events/{id}/cancel` com `reason`

```bash
curl -X POST https://SEU-DOMINIO/api/public/group-events \
  -H "Content-Type: application/json" \
  -d '{"group_id":"UUID","title":"Viagens","format":"online","date":"2027-01-06","time":"19:00","duration_minutes":60,"min_participants":3,"max_participants":10,"repeat_weeks":4}'
```

Presencial usa `"format":"in_person"` e `place_id`, de `GET /api/public/group-places`. Sem `place_id`, ou com `null`, fica com o local a definir.

### Limite de Solicitacoes

- **Status**: Implementado (`lib/booking/request-limit.ts`)
- So mentorias gratuitas solicitadas pelo mentorado (`bookings.requested_at` preenchido), somando todos os mentores. Criadas no painel ou por trilha nao contam
- Ate 3 por mes do calendario (Brasilia). Canceladas contam; rascunhos nao
- Depois de uma mentoria concluida, a proxima so 1 mes apos a data da sessao
- Validado ao salvar o rascunho e no envio final. Minhas Mentorias mostra a data de liberacao no lugar de "Agendar mentoria"

### Rascunho da Solicitacao

- **Status**: Implementado (`booking_drafts`, `lib/booking/drafts.ts`)
- Ao informar os dados de contato, a solicitacao vira rascunho e reserva o horario por 24h. O mentor so recebe depois do envio final, e pode usar um horario que ainda e so reserva
- `POST/DELETE /api/booking/draft`, `POST /api/booking/draft/materials` e `POST /api/booking` (envio final), autorizados por token de 7 dias valido so para aquele rascunho
- Retomada: no mesmo aparelho pelo IndexedDB (inclui o PDF, expira em 7 dias) ou em qualquer um por Minhas Mentorias → "Falta pouco para enviar"
- Repetir o tema com o mesmo mentor cancela a solicitacao anterior em aberto

### Materiais de Preparacao

- **Status**: Implementado
- Curriculo (PDF, ate 4 MB) e LinkedIn obrigatorios na mentoria gratuita; GitHub e portfolio opcionais. O fluxo pago nao muda
- Ficam ligados a mentoria (`bookings.linkedin_url`, `github_url`, `portfolio_url`, `resume_id`) e completam o perfil
- Quem esta logado em Minhas Mentorias pode usar um curriculo ja salvo; visitante nao ve nada do perfil
- Como o e-mail nao e verificado nesse momento, nada do perfil e sobrescrito: links so preenchem campos vazios e o curriculo so vira padrao se nao houver outro. O mentor recebe o que foi enviado em qualquer caso
- Mentor (mesmo sem ser admin): Admin → Agendamentos → Detalhes, bloco "Preparacao". Acessa todos os curriculos, links e o PDF do LinkedIn de quem tem ou teve mentoria com ele; os demais respondem 404. Downloads sao auditados
- Mentorado: Minhas Mentorias → detalhe da mentoria, "O que voce enviou". Depois, envia ou altera tudo por la

### Acompanhamento da Mentoria

- **Status**: Implementado (`components/dashboard/admin/follow-up/`)
- Admin → Agendamentos → "Acompanhamento", em toda mentoria com mentorado, exceto canceladas. Tambem em Mentorados → Historico
- Historico: registros curtos com etiqueta (`booking_notes`), desta e das outras sessoes. "Só eu vejo" fica visivel apenas para quem escreveu, nem o admin ve. Os demais aparecem para o mentorado quando a mentoria e concluida, na tela e no PDF
- Checklist da sessao, tarefas para o mentorado ou para o mentor (`booking_tasks.assignee`; as do mentor nunca aparecem para o mentorado) e materiais
- Tudo salva na hora. "Concluir mentoria" muda o status e envia o e-mail
- O mentor ve so as proprias sessoes com o mentorado; o admin ve todas
- Etiquetas e checklist padrao por mentor em Configuracoes → "Meu Acompanhamento" (`mentor_settings`). Sem configuracao propria, vale o checklist da plataforma

### PWA

- `public/sw.js` guarda so paginas publicas. Areas com login nunca entram no cache
- Sem conexao e sem copia salva, mostra `public/offline.html`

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
- Bloqueio de dias inteiros em Horarios (`/admin/slots`): um dia, varios dias ou um periodo, para todos os
  horarios do mentor, inclusive os criados depois. Mentorias ja marcadas sao mantidas, com aviso antes de salvar.
  O mentor ainda pode marcar uma mentoria manualmente em um dia bloqueado
- Feriados em Horarios (`/admin/slots`): o admin cadastra o dia, que pode repetir todo ano, e nenhum mentor
  aparece na agenda. Cada mentor pode escolher atender em um feriado; a escolha vale so para a data daquele ano
- Tabela de bookings com filtros e acoes de status (confirmar, solicitar pagamento, agendar, acompanhamento, cancelar)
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
- Leitura publica na ArtigosTech; aqui ficam o cadastro e as APIs
- Upload de PDFs pelo admin (Vercel Blob, max 5MB)
- Categorias gerenciaveis pelo admin

### curadoria de Vagas

- **Status**: Implementado
- Vagas aprovadas aparecem na JobsTech; aqui ficam o cadastro, a aprovacao e as APIs
- Mentorados podem postar vagas (pendente aprovacao)
- HR/admin: vagas auto-aprovadas

### `GET /api/public/bookings` (agendamentos nao concluidos)

- Sem token. Filtros opcionais: `mentor_id`, `status`, `date_from`/`date_to` (`YYYY-MM-DD`), `page`, `page_size` (max 100)
- Cada item: `id`, `status`, `booking_type`, `session_date`, `start_time`, `notes`, `google_meet_url`, `created_at`, `topic` (`{ id, name }` ou `null`), `mentee_name` e `mentor` — o mentor com quem o mentorado pediu a mentoria: `{ id, name }` ou `null`. Email/WhatsApp do mentor nao sao expostos
- Resposta: `{ data: [...], total, page, page_size }`

### `POST /api/public/bookings` (cria rascunho)

- Sem token. Cria um **rascunho**, nao uma mentoria: curriculo e LinkedIn sao obrigatorios e so o mentorado pode envia-los
- `201`: `{ success, status: "draft", missing, hold_until, continue_url }`. O mentorado termina em `continue_url` (login de Minhas Mentorias)
- `403` com `code: "limit"` quando o limite de solicitacoes foi atingido; `409` com `code: "slot_taken"` se o horario esta ocupado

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

- O **admin** cria, edita, ativa e remove temas em `/admin/topics`, e marca quais mentores atendem cada um
- O **mentor** ve os temas ativos e liga ou desliga os que atende; nao cria nem edita
- Selecao em `mentor_topics` (mentor x tema). Um tema pode ter varios mentores; sem nenhum, nao aparece no site
- Remover arquiva (`archived_at`): some das telas, mas o historico das mentorias mantem o nome
- Rotas: `POST/PUT/DELETE /api/admin/topics` (so admin) e `PUT /api/admin/topics/[id]/selection` (mentor para si, admin para qualquer mentor)
- Mentorias pagas (`paid_mentorships`) sao outro cadastro e nao seguem esta regra

Carga inicial:

### Gratuitos

| Frente   | Tema                                     |
| -------- | ---------------------------------------- |
| Carreira | Transicao de Carreira e Direcionamento   |
| Carreira | Curriculo, LinkedIn e Portfolio          |
| Carreira | Preparacao para Processos Seletivos      |
| Carreira | SOS: Sobrecarga e Organizacao            |
| Tecnico  | Programacao do Zero e Fundamentos        |
| Tecnico  | Desenvolvimento Web na Pratica           |
| Tecnico  | Desenvolvimento com IA                   |
| Tecnico  | Ingles para Times Tech (Iniciante)       |

Antes do deploy: `pnpm db:apply:mentor-topics`. Depois do deploy: `pnpm db:apply:topics --karla=<email> --adriano=<email>` (simula; `--apply` grava), que deixa so estes 8 e arquiva **todos** os outros. Nao rodar de novo depois de criar temas pelo painel.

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
| `components/topic-step.test.tsx`            | Filtragem e selecao de temas                                                        | 9       |
| `components/datetime-step.test.tsx`         | Slots free/paid, disponibilidade, scarcity badge                                    | 10      |
| `components/contact-step.test.tsx`          | Campos obrigatorios, banner autenticado, notes paid-only                            | 13      |
| `components/review-step.test.tsx`           | Revisao free (PIX doacao) e paid (R$50, pagamento)                                  | 11      |
| `components/payment-step.test.tsx`          | Estados: creating, awaiting (QR/timer), succeeded, failed, expired                  | 13      |
| `components/booking-success.test.tsx`       | Mensagem free vs paid, reset                                                        | 6       |
| `components/booking-stepper.test.tsx`       | Barra de progresso, step indicators                                                 | 5       |
| `components/step-navigation.test.tsx`       | Botoes Voltar/Proximo, estados disabled                                             | 8       |
| `components/landing.test.tsx`               | Cards de temas e FAQ da home                                                        | 4       |
| `components/booking-materials-views.test.tsx` | Materiais na visao do mentor e do mentorado                                       | 4       |
| **API Routes**                              |                                                                                     |         |
| `api/booking.test.ts` | Rascunho, reserva de 24h, limite, envio final e e-mail ao mentor | 26 |
| `api/payment-create-intent.test.ts`         | POST /api/payment/create-intent: validacao Zod, Stripe PaymentIntent                | 9       |
| `api/payment-webhook.test.ts`               | POST /api/payment/webhook: assinatura, booking+payment insert, email [PAGO]         | 11      |
| `api/admin-bookings.test.ts`                | PUT /api/admin/bookings/[id]: auth, status flow, Google Calendar, emails por status | 18      |
| `api/admin-calendar.test.ts`                | Calendar auth (OAuth consent/tokens), criar evento, validacao                       | 14      |
| `api/booking-draft-materials.test.ts` | Curriculo e links do rascunho: token, dono, validacoes, perfil protegido | 11 |
| `api/follow-up.test.ts` | Privacidade dos registros e tarefas, configuracoes do mentor | 7 |
| `api/mentor-materials-access.test.ts`       | Mentor nao admin baixa materiais so dos seus mentorados                             | 7       |
| `api/mentee-materials.test.ts`              | Mentorado baixa so o proprio curriculo                                              | 3       |
| **Integracao**                              |                                                                                     |         |
| `integration/unified-booking-form.test.tsx` | Fluxo completo: free (5 steps) e paid (6 steps), fallback, erro                     | 8       |
| `integration/booking-lifecycle.test.ts`     | Ciclo de vida completo: free e paid (booking → confirm → schedule → complete)       | 8       |
| `integration/booking-with-materials.test.tsx` | Triagem, materiais obrigatorios, terminar depois e retomada | 10 |
| **Lib**                                     |                                                                                     |         |
| `lib/request-limit.test.ts` | Regra do limite de solicitacoes | 6 |
| `lib/booking-reducer.test.ts` | Reducer: todas as actions, step config, reset | 19 |
| `lib/topic-catalog.test.ts`                 | Rotas da triagem e vinculo com os temas do banco                                    | 7       |
| `lib/rrule-utils.test.ts`                   | RRule: construcao e expansao de datas recorrentes                                   | 15      |
| `lib/email-templates.test.ts`               | Todos os templates: mentor, confirmed, payment, scheduled, completed, cancelled     | 33      |
| `lib/google-calendar.test.ts`               | OAuth, createCalendarEvent (attendees, timezone, Meet), deleteCalendarEvent         | 22      |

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
Passo 1: Foco → Seleciona a rota (ou "Ja sei o tema")
Passo 2: Tema → Seleciona o tema, que ja define o mentor
Passo 3: Seu momento → Seleciona o momento e, se quiser, escreve o objetivo
Passo 4: Data e horario → Seleciona slot disponivel do mentor
Passo 5: Seus dados → Preenche nome, email, WhatsApp e origem
         → POST /api/booking/draft (confere o limite e reserva o horario por 24h)
Passo 6: Materiais → Curriculo e LinkedIn obrigatorios → POST /api/booking/draft/materials
Passo 7: Confirmacao → Revisao + "Solicitar mentoria"
         → POST /api/booking (cria a mentoria e apaga o rascunho)
         → Email SMTP para mentor
         → Tela de sucesso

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
