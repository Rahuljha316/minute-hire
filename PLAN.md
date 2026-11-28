# MinuteHire — Implementation Plan

Source: `MinuteHire — Full Stack Developer Assessment.pdf` (4 pages)
Task 1 reference: https://hirelysaas.framer.website/
Status: **Final. Ready for implementation.**

**Working model:** Claude builds each stage. You check it at the checkpoints marked ✅ (API in Swagger, UI in the browser, the voice in Chrome). A stage starts only after the previous checkpoint passes.

---

## 1. Requirements

### Mandatory
| # | Requirement | Source |
|---|---|---|
| M1 | Copy the **Hirely homepage**: layout, typography, spacing, animations, hover effects, scroll effects, responsive behaviour, other visual effects | Task 1 |
| M2 | Task 1 deployed on a free host (Vercel) | Task 1 |
| M3 | Authentication with **three roles: Admin, Teacher, Student** | Task 2 |
| M4 | Student and Teacher each get a **"Speak / Start Conversation"** voice AI interface (Teacher in a teacher context) | Task 2 |
| M5 | **Admin dashboard** showing activity logs: user, role, conversation, timestamp, request/response | Task 2 |
| M6 | A real LLM call (Gemini), shown as a **Voice → AI → Response** loop | AI Integration |
| M7 | **Swagger/OpenAPI**, reachable on the deployed backend at `/swagger` | API Docs |
| M8 | Deployed backend and RBAC app | Submission |
| M9 | **ER diagram** (listed only in the final submission line on page 4) | Submission |
| M10 | Working credentials for Admin, Teacher, Student | Submission |

Also graded: error handling, API design, overall implementation quality.

**What you submit:** frontend URL, backend URL, Swagger URL, ER diagram, credentials for all three roles. No repo or README.

### Optional (only after everything mandatory works)
RAG, streaming responses, server-side speech-to-text (Whisper), admin user management, charts and analytics, CSV export of logs, refresh tokens, dark mode.

---

## 2. Stack and environments

| Concern | Choice |
|---|---|
| Task 1 | Vite + React + TS + Tailwind + Framer Motion → **Vercel** |
| Task 2 backend | Node + Express + TS + **Sequelize v6** (`pg`, `pg-hstore`) |
| Migrations/seeds | **Umzug** with TS migrations (the engine `sequelize-cli` uses) |
| Task 2 frontend | Vite + React + TS + Tailwind, built and served by the same Express app |
| LLM | **Gemini Flash** (free tier) behind an `LLMProvider` interface |
| Speech | **Browser Web Speech API** (`SpeechRecognition` + `speechSynthesis`), with a typed fallback |
| API docs | `swagger-ui-express` at `/swagger` + hand-written `openapi.yaml` |
| Auth | JWT (Bearer) + bcrypt |

### Environments
| Environment | Database | Used for |
|---|---|---|
| **Development** | **Local PostgreSQL 18** (Windows service `postgresql-x64-18`), database `minutehire_dev`, schema `minutehire` | All day-to-day development and manual checks |
| **Test** | **Local PostgreSQL 18**, a separate database `minutehire_test`, schema `minutehire` | Automated tests. The tests recreate the schema on each run |
| **Production** | **Existing Render PostgreSQL** (available until 2026-12-12), schema `minutehire`, through the Internal URL | The deployed app only |

- Nothing during development or testing ever connects to Render. The Render URL exists only in the Render web service's environment variables.
- All three environments use the same `minutehire` schema, so the isolation code tested locally is the code that runs in production.

---

## 3. Project structure

```
minute-hire/
├── hirely-clone/                     # TASK 1 (Vercel)
│   └── src/
│       ├── components/  Navbar, Hero, Benefits, KeyFeatures, Payroll,
│       │                ExtraFeatures, FAQ, ClosingCTA, Footer
│       ├── components/ui/  Button, Reveal, Accordion, Marquee
│       ├── assets/
│       └── styles/ tokens
│
└── platform/                         # TASK 2 (single Render web service)
    ├── server/
    │   ├── .env.example     (local values; .env is git-ignored)
    │   └── src/
    │       ├── config/          env.ts (zod-validated, fail fast), database.ts
    │       ├── db/
    │       │   ├── models/      User, Conversation, Message, ActivityLog, index.ts
    │       │   ├── migrations/  0000-create-schema … 0004-create-activity-logs
    │       │   ├── seeders/     0001-demo-users
    │       │   ├── umzug.ts     migrator + seeder (tracking tables in `minutehire`)
    │       │   └── verifyIsolation.ts
    │       ├── middleware/      authenticate, authorize, validate, errorHandler,
    │       │                    rateLimit, requestId
    │       ├── modules/         auth/, ai/, conversations/, logs/, health/, users/ (opt)
    │       ├── services/llm/    LLMProvider, gemini.ts
    │       ├── rbac/permissions.ts
    │       ├── docs/            openapi.yaml, er-diagram.mmd, er-diagram.png
    │       └── app.ts / server.ts
    ├── server/tests/            vitest + supertest (local minutehire_test DB)
    ├── scripts/smoke.mjs        deployment smoke test (any base URL)
    └── client/src/
        ├── api/  auth/ (AuthContext, ProtectedRoute)
        ├── hooks/ useSpeechRecognition, useSpeechSynthesis
        ├── components/ VoiceChat (shared by Student & Teacher)
        └── pages/ Login, student/, teacher/, admin/ (Logs, LogDetail)
```

---

## 4. Database (PostgreSQL + Sequelize)

### 4.1 Schema isolation rules (must hold in every environment)
1. Every MinuteHire object lives in the **`minutehire` schema**: tables, constraints, indexes, and the Umzug tracking tables `SequelizeMeta` and `SequelizeData`.
2. **Never modify `public` or the existing project's tables.**
   - No `sequelize.sync()` anywhere.
   - No unqualified `CREATE`, `ALTER` or `DROP` statements.
   - No `DROP SCHEMA` in application code.
3. Migrations pass `{ tableName, schema: 'minutehire' }` to every `queryInterface` call. Raw SQL always names the schema explicitly (`minutehire.users`).
4. **Production database:** before the first deploy, run once from your machine with the External URL:
   1. Back up the data: `pg_dump -Fc -f backup-before-minutehire.dump`.
   2. Save the current list of `public` tables: `npm run db:snapshot-public -- public-tables-before.txt`.

### 4.2 Sequelize configuration (`config/database.ts`)
```ts
new Sequelize(env.DATABASE_URL, {
  dialect: 'postgres',
  logging: false,
  schema: env.DB_SCHEMA,                   // 'minutehire'
  searchPath: env.DB_SCHEMA,
  dialectOptions: {
    prependSearchPath: true,
    ssl: env.DB_SSL ? { require: true, rejectUnauthorized: false } : false,
  },
  define: { schema: env.DB_SCHEMA, underscored: true, timestamps: true },
  pool: { max: 5, min: 0, idle: 10_000 },
});
```
- **Umzug configuration:**
  - `new SequelizeStorage({ sequelize, schema: 'minutehire', tableName: 'SequelizeMeta' })`
  - The seeder uses `tableName: 'SequelizeData'` in the same schema.
- **Umzug bootstrap order** (in `db/umzug.ts`, used by the CLI scripts, tests and server startup):
  1. `sequelize.authenticate()`.
  2. `CREATE SCHEMA IF NOT EXISTS minutehire` as raw SQL, **before** `SequelizeStorage` is created. Otherwise Umzug tries to read `minutehire."SequelizeMeta"` before the schema exists and fails on a fresh database.
  3. Create the migrator and seeder, then run `up()`.
- Migration `0000-create-schema` is kept and is also idempotent (`IF NOT EXISTS`), so running it after the bootstrap step does nothing.
- **Roles and status values:** stored as `STRING` with `isIn` validation plus a DB `CHECK` constraint. Native ENUMs are avoided because of Sequelize bugs outside the `public` schema.

### 4.3 Schema isolation verification
- `db/verifyIsolation.ts`: run with `npm run db:verify [-- --public-snapshot <file>]`, and also checked by server startup, `/health` and the test suite. It confirms:
  1. `information_schema.tables WHERE table_schema = 'minutehire'` returns exactly `users, conversations, messages, activity_logs, SequelizeMeta, SequelizeData`.
  2. The `public` table list matches a snapshot taken with `npm run db:snapshot-public -- <file>` before MinuteHire first touched the database; any added or removed table fails. It does **not** look for our table names in `public`: the shared production database very likely already has `public.users` and possibly `public."SequelizeMeta"`, and those are fine. Without `--public-snapshot`, check 2 is reported as "skipped (no snapshot)", not as a failure.
  3. Every model's `getTableName()` returns `{ schema: 'minutehire', … }`.
  4. Every foreign key in `minutehire` references only tables in `minutehire`.
- **Startup and `/health`** run checks 1, 3 and 4 only (no snapshot is available there).
- **Automated test:** snapshot `public`, migrate a fresh `minutehire_test` database and assert checks 1–4 against the snapshot. Then run migrate-down and migrate-up again, and assert `public` is still unchanged. A second test first creates `public.users` and `public."SequelizeMeta"`, then asserts that migrations, seeding and the startup check still pass and that both tables (structure and rows) are unchanged.
- **Production:**
  1. After the first deploy, run `npm run db:verify -- --public-snapshot public-tables-before.txt` against the External URL.
  2. All four checks must pass (check 2 compares `public` with the saved snapshot).
  3. Record the result before submitting.

### 4.4 Models
```
User          id UUID PK, name, email UNIQUE, password_hash, role (ADMIN|TEACHER|STUDENT),
              is_active BOOL, last_login_at, created_at, updated_at
Conversation  id UUID PK, user_id FK→users, title, role_context (TEACHER|STUDENT),
              created_at, updated_at
Message       id UUID PK, conversation_id FK→conversations, sender (USER|ASSISTANT),
              content TEXT, input_mode (VOICE|TEXT), created_at
ActivityLog   id UUID PK, user_id FK→users NULL, user_role, action (LOGIN|LOGIN_FAILED|
              LOGOUT|AI_INTERACTION|AI_ERROR|ACCESS_DENIED), conversation_id FK NULL,
              request_payload JSONB, response_payload JSONB, status (SUCCESS|FAILURE),
              status_code INT, latency_ms INT, model, tokens_used INT,
              ip_address, user_agent, created_at
```
- `password_hash` is excluded by `defaultScope` and `toJSON`.
- `user_role` is copied onto each log entry so the history stays correct even if the user's role changes later.

### 4.5 Associations
```ts
User.hasMany(Conversation, { foreignKey: 'userId', as: 'conversations', onDelete: 'CASCADE' });
Conversation.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Conversation.hasMany(Message, { foreignKey: 'conversationId', as: 'messages', onDelete: 'CASCADE' });
Message.belongsTo(Conversation, { foreignKey: 'conversationId', as: 'conversation' });
User.hasMany(ActivityLog, { foreignKey: 'userId', as: 'activityLogs', onDelete: 'SET NULL' });
ActivityLog.belongsTo(User, { foreignKey: 'userId', as: 'user' });
ActivityLog.belongsTo(Conversation, { foreignKey: 'conversationId', as: 'conversation', onDelete: 'SET NULL' });
```

### 4.6 Migrations
| File | Does |
|---|---|
| `0000-create-schema` | `CREATE SCHEMA IF NOT EXISTS minutehire`. Its `down` does nothing; the schema is never dropped by code |
| `0001-create-users` | `users`, unique email, role `CHECK` |
| `0002-create-conversations` | FK → users `CASCADE`, index `(user_id, updated_at)` |
| `0003-create-messages` | FK → conversations `CASCADE`, index `(conversation_id, created_at)` |
| `0004-create-activity-logs` | FKs `SET NULL`, indexes on `created_at DESC`, `user_role`, `user_id`, `action` |

Scripts: `db:migrate`, `db:migrate:undo`, `db:seed`, `db:status`, `db:verify`.

**Fresh-database check:** migrations must work on a completely empty database. Before Stage 2.1 is signed off:
1. Drop and recreate the local `minutehire_dev` database.
2. Run `db:migrate`, `db:seed` and `db:verify`.
3. Run `db:migrate` and `db:seed` again to confirm they do nothing the second time.

The test suite repeats this on every run, starting from an empty `minutehire` schema in `minutehire_test`.

### 4.7 Seeding
- `0001-demo-users` creates Admin, Teacher and Student with bcrypt-hashed passwords using `findOrCreate`, so the seed is **idempotent**.
- Passwords come from the `SEED_*_PASSWORD` environment variables, and the credentials are written down for the submission.
- In development only, the seed also adds a few sample conversations and logs so the Admin dashboard has data from the start.
- Demo accounts get **no special protection**. Seeding just recreates them if they are missing.

### 4.8 ER diagram (M9)
- **Source:** `docs/er-diagram.mmd` (Mermaid `erDiagram`).
- **Export:** `npx @mermaid-js/mermaid-cli -i er-diagram.mmd -o er-diagram.png`.
- **Check:** compare it against the local `minutehire` schema in pgAdmin, which comes with PostgreSQL 18.
- **Serve:** at `/er-diagram`, and link it from the Swagger description.

---

## 5. API and RBAC

| Permission | Admin | Teacher | Student |
|---|---|---|---|
| `ai:converse` | – | ✅ | ✅ |
| `conversations:read:own` | – | ✅ | ✅ |
| `logs:read:all` | ✅ | – | – |
| `users:read` (optional) | ✅ | – | – |

**Middleware chain:** `authenticate` → `authorize(permission)` → `validate(zod)` → controller.
- A failed authorization returns 403 and writes an `ACCESS_DENIED` log entry.
- The server enforces access. The UI only hides routes the role can't use.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/v1/auth/login` | public (rate-limited) | `{accessToken, user}`. Logs LOGIN or LOGIN_FAILED |
| POST | `/api/v1/auth/logout` | auth | Logs LOGOUT. The client deletes its token (see below) |
| GET | `/api/v1/auth/me` | auth | Current user and permissions |
| POST | `/api/v1/ai/conversations` | Teacher, Student | Start a conversation |
| GET | `/api/v1/ai/conversations` | Teacher, Student | Your own conversations |
| GET | `/api/v1/ai/conversations/:id` | owner | Messages |
| POST | `/api/v1/ai/conversations/:id/messages` | owner | `{text, inputMode}` → Gemini → `{reply}`. Logs AI_INTERACTION |
| GET | `/api/v1/admin/logs` | Admin | Filters `role, userId, action, from, to, page, limit` |
| GET | `/api/v1/admin/logs/:id` | Admin | Full request and response |
| GET | `/api/v1/admin/stats` | Admin | Counts (optional) |
| GET | `/health` | public | App, DB, schema and migration status (see §8.2) |
| GET | `/api/v1` | public | API metadata (name, version, docs link) |
| GET | `/swagger`, `/swagger.json`, `/er-diagram` | public | Docs |

**Errors:** a central handler returns `{ error: { code, message, details?, requestId } }`.
- It maps Zod and Sequelize errors to 400 or 409, an unauthenticated request to 401, a forbidden one to 403, a missing resource to 404, a rate limit to 429, a Gemini failure to 502, and anything else to 500.
- The Gemini call has a 15s timeout.
- Transaction handling for AI messages is described in §6.

**Logout:** JWTs are stateless and there is no token blacklist.
- `POST /auth/logout` writes a `LOGOUT` activity log and returns 200. The client then deletes the token from storage and goes to the login page.
- The token itself **stays valid until it expires** (8–12h). This is documented in the Swagger description of the logout endpoint.

---

## 6. AI voice interaction

```
[🎤 Start Conversation] → SpeechRecognition (live interim transcript)
   → POST /conversations/:id/messages {text, inputMode:"VOICE"}
   → server: save USER message → Gemini (no transaction open) → save reply + log
   → client: reply bubble + speechSynthesis.speak(reply)
```

**Server steps and transactions.** No database transaction is ever held open during the Gemini call.
1. Check ownership, then save the **USER message** on its own, without a transaction.
2. Load the last ~10 messages and the role system prompt (role taken from the JWT). Call **Gemini outside any transaction**, with a 15s timeout.
3. **On success:** in one short transaction, save the **ASSISTANT message** and the `AI_INTERACTION` log (request, response, latency, model, tokens, status SUCCESS). Return `{ reply }`.
4. **On failure** (timeout, rate limit, API error): write an `AI_ERROR` log separately, without a transaction, recording the request, error message, latency and status FAILURE. Then return 502 in the standard error format.
   - The USER message is kept, so the conversation shows what was asked, and the client offers "Retry".
   - Failed requests always appear in the Admin logs.
- **Student:** a tutor that explains step by step and quizzes the student.
- **Teacher:** a teaching assistant for lesson plans, quizzes and rubrics.
- Both keep answers short so they work well spoken aloud.
- **Interface states:** `idle → listening → thinking → speaking`, plus a "Stop speaking" button.
- **Handled cases:** mic permission denied, unsupported browser (typed fallback and a banner), nothing heard, LLM error (retry).

---

## 7. Development stages (AI-paced)

Claude does the build time. The ✅ checkpoint is what you verify before the next stage starts. Wall-clock time depends mostly on how quickly the checkpoints and external accounts get done, not on writing code.

### Task 2 — MinuteHire platform
| Stage | Claude builds | ✅ You verify | Est. |
|---|---|---|---|
| **2.0 Setup** | Scaffold server and client, local `minutehire_dev` + `minutehire_test` databases, `.env.example`, env validation | `npm run dev` starts; `/health` shows the local DB is OK | 20 min |
| **2.1 Database and auth** | Sequelize config, 4 models + associations, Umzug bootstrap + migrations 0000–0004, seed, `db:verify`, login/me/logout, error handler | Fresh-database check passes (§4.6); `db:verify` passes; log in through Swagger as each of the 3 roles | 40 min |
| **2.2 RBAC and logging** | Permission map, `authorize`, activity log service, RBAC tests | The RBAC test matrix passes; a Student calling `/admin/logs` gets 403 | 20 min |
| **2.3 AI service** | Gemini provider, role prompts, conversation and message endpoints (transaction handling as in §6) | Swagger: a message returns a reply and an `AI_INTERACTION` log; an invalid Gemini key returns 502 and an `AI_ERROR` log | 30 min |
| **2.4 Early deploy and smoke test** | Render web service, production environment variables, `scripts/smoke.mjs` | Backup and `public` snapshot taken; the smoke test passes on the Render URL; `db:verify` passes on Render | 30 min |
| **2.5 Frontend** | Login, protected routes by role, VoiceChat, Student and Teacher pages | Talk to it in Chrome as Student and as Teacher | 60 min |
| **2.6 Admin dashboard** | Logs table, filters, pagination, detail drawer, stat cards | The Admin sees both voice conversations with their request/response | 40 min |
| **2.7 Docs and final deploy** | Full `openapi.yaml`, ER diagram at `/er-diagram`, redeploy, keep-alive ping | Swagger "Authorize" and "Try it out" work in production; the smoke test passes | 30 min |

### Task 1 — Hirely homepage (can run in parallel)
| Stage | Claude builds | ✅ You verify | Est. |
|---|---|---|---|
| **1.0 Study the reference** | Screenshots at 1440/768/390px; tokens for fonts, colors, spacing and shadows; list of animations | — | 20 min |
| **1.1 Structure** | All 9 sections with the real copy | Side-by-side comparison on desktop | 60 min |
| **1.2 Motion** | Scroll reveals, hover effects, navbar change on scroll, FAQ accordion, marquee or parallax | Animations feel like the reference | 40 min |
| **1.3 Responsive and deploy** | Mobile navigation, breakpoint fixes, Vercel deploy | Check on your phone and at 768px | 30 min |
| **1.4 Fidelity passes** | Fixes from your notes (usually 1–3 rounds) | Sign-off | 30–60 min |

### Finish
| Step | Est. |
|---|---|
| Full check on the deployed URLs (all roles, voice, mobile, Swagger, ER diagram) | 30 min |
| Submission package | 10 min |

**Estimate: about 6–8 hours wall-clock** for both tasks, including your verification time. Building Task 1 in parallel saves about 2 more hours. The rest of the 24 hours is a buffer, mostly for the work that depends on you:
- Render and Vercel deploy problems.
- Rounds of visual fidelity fixes on Task 1.
- Getting accounts and API keys.

---

## 8. Testing and deployment

### 8.1 Automated tests (local only)
- Vitest + Supertest against the **local `minutehire_test` database**, never Render.
- The test configuration fails fast unless `DATABASE_URL` points at `localhost`/`127.0.0.1` and the database name ends in `_test`.
- **Setup:** drop and recreate the `minutehire` schema inside `minutehire_test`, then migrate. This is safe because the whole database exists only for tests.
- Gemini is mocked, so tests make no network calls.
- **Cases:**
  - schema isolation (§4.3);
  - login success and failure;
  - the RBAC matrix (403 and 401 cases);
  - a user can't read another user's conversation;
  - migrations run on an empty schema and a second run does nothing;
  - a successful AI exchange saves the reply and an `AI_INTERACTION` log;
  - a failing (mocked) Gemini call returns 502, keeps the USER message and writes an `AI_ERROR` log;
  - logout writes a `LOGOUT` log;
  - the error response format.

### 8.2 Early deployment smoke test (`scripts/smoke.mjs <BASE_URL>`)
- **When it runs:**
  - in Stage 2.4, right after the first Render deploy;
  - after every later deploy;
  - locally against `http://localhost:4000`.
- **Checks:**
  1. **Environment variables:** at startup the server validates `DATABASE_URL`, `DB_SCHEMA`, `JWT_SECRET`, `GEMINI_API_KEY`, `NODE_ENV` and `SEED_*` with zod, and exits with a clear message if any is missing or invalid. `/health` reports `env: ok` without revealing the values.
  2. **Health endpoint:** `GET /health` returns 200 with `{ status, db: "ok", schema: "minutehire", migrations: { applied: 5, pending: 0 }, isolation: "ok", uptime, version }`.
  3. **Database connectivity:** `sequelize.authenticate()` plus a `SELECT 1`, called from within `/health`.
  4. **API availability:**
     - `GET /api/v1` returns 200;
     - `POST /auth/login` with bad credentials returns 401 in the standard error format;
     - logging in as Student returns 200 with a token;
     - `GET /auth/me` returns 200;
     - a Student calling `GET /admin/logs` gets 403;
     - `GET /swagger` returns 200.
  5. **Optional:** `--with-ai` sends one real Gemini message to confirm the key works in production.
- The script prints a pass/fail table and exits non-zero on any failure.

### 8.3 Render (production only)
- **Build:** `npm ci && npm run build`. **Start:** `node dist/server.js`.
- **Startup order:**
  1. Validate environment variables.
  2. Umzug bootstrap: `CREATE SCHEMA IF NOT EXISTS minutehire`, then `migrator.up()`.
  3. `seeder.up()` (idempotent).
  4. Isolation check (checks 1, 3 and 4 of §4.3; check 2 needs the snapshot and is run with `db:verify`): refuse to start if it fails.
  5. Start listening.
- **Environment variables:** `DATABASE_URL` (Render **Internal** URL), `DB_SCHEMA=minutehire`, `DB_SSL=false`, `JWT_SECRET`, `GEMINI_API_KEY`, `NODE_ENV=production`, `SEED_ADMIN_PASSWORD`, `SEED_TEACHER_PASSWORD`, `SEED_STUDENT_PASSWORD`.
- **Region:** the web service goes in the same region as the database.
- **Health check path:** `/health`. UptimeRobot pings it every 5 minutes.

### 8.4 Vercel (Task 1)
Vite preset with an SPA rewrite.

### 8.5 Credentials (documented for submission)
`admin@minutehire.dev`, `teacher@minutehire.dev`, `student@minutehire.dev`, with passwords taken from the `SEED_*` values.

---

## 9. Priorities and risks
1. **Must work:** login for 3 roles → voice → Gemini → spoken reply → Admin logs → Swagger → ER diagram, all deployed.
2. **Must look right:** Hirely sections, animations, mobile layout.
3. **Nice to have:** stat cards, filters, typed fallback, toasts.
4. **Only if time remains:** RAG, Whisper, streaming, user CRUD.

| Risk | Mitigation |
|---|---|
| Damaging existing project data on Render | `minutehire` schema only, backup and `public` snapshot first, no `sync()`, isolation check at startup, tests never touch Render |
| Development or tests accidentally using Render | The Render URL exists only in Render's environment variables; tests refuse any non-localhost DB |
| Database expires on 2026-12-12 | Outlasts the evaluation. Keep a `pg_dump -n minutehire` export |
| Deploy problems found late | Early deploy and smoke test in Stage 2.4 |
| Render cold start | Keep-alive ping |
| Web Speech only works in Chromium | Typed fallback and a banner |
| Gemini rate limits | Short prompts, retry with backoff, provider interface |
