# MinuteHire: Render deploy checklist

One Render **web service** serves the API, Swagger, the ER diagram and the built React client.
The database is the existing Render PostgreSQL instance. MinuteHire only ever touches the
`minutehire` schema (PLAN.md §4.1) and never changes `public`.

Run the commands from `platform/` unless a step says otherwise. Use the **External** database URL
for anything run from your machine and the **Internal** URL in Render's environment variables.

```bash
# Your machine only. Never commit this or paste it into a file in the repo.
export EXT_DB_URL='postgresql://USER:PASSWORD@HOST.region-postgres.render.com/DBNAME'
```

---

## 1. Database pre-checks (before the first deploy)

PostgreSQL client tools (`psql`, `pg_dump`) must be the same major version as the server or newer.

- [ ] **Can this user create a schema?**
  ```bash
  psql "$EXT_DB_URL" -c "SELECT current_user, has_database_privilege(current_database(), 'CREATE') AS can_create_schema;"
  ```
  `can_create_schema` must be `t`. If it is `f`, ask the database owner to run
  `CREATE SCHEMA minutehire AUTHORIZATION <user>;` once. The bootstrap uses `CREATE SCHEMA IF NOT EXISTS`, so that works too.

- [ ] **Does `minutehire` already exist?**
  ```bash
  psql "$EXT_DB_URL" -c "SELECT schema_name FROM information_schema.schemata WHERE schema_name = 'minutehire';"
  psql "$EXT_DB_URL" -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'minutehire' ORDER BY 1;"
  ```
  - No rows: fine. The first start creates it.
  - It exists and holds only `users, conversations, messages, activity_logs, SequelizeMeta, SequelizeData`:
    fine, this is a previous MinuteHire run. Migrations and seeds are idempotent.
  - It holds **other** tables: stop. The startup isolation check will refuse to start. Find out
    who owns them before you change anything.

- [ ] **Backup** (keep the file outside the repo):
  ```bash
  pg_dump "$EXT_DB_URL" --format=custom --no-owner --file="minutehire-predeploy-$(date +%Y%m%d-%H%M).dump"
  ```
  Check it: `pg_restore --list <file> | head`.

- [ ] **Snapshot of the `public` tables**, taken BEFORE MinuteHire first touches the database.
  It is compared after the deploy to prove that `public` was not changed:
  ```bash
  DATABASE_URL="$EXT_DB_URL" DB_SSL=true npm run db:snapshot-public -w server -- ../public-before.txt
  ```
  (Other required variables come from `server/.env`; the variables set on the command line win.)

---

## 2. Render web service settings

| Setting | Value |
|---|---|
| Type | Web Service, from the GitHub repo |
| Region | **The same region as the database** (the Internal URL only works within one region) |
| Branch | `main` |
| Root Directory | `platform` |
| Runtime | Node |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` (runs `node dist/server.js` in `server/`) |
| Health Check Path | `/health` |
| Instance type | Free is fine (it sleeps after about 15 minutes idle; see the keep-alive step) |
| Auto-deploy | On |

`--include=dev` matters: TypeScript, Vite and Tailwind are devDependencies, and `npm ci` skips them
when `NODE_ENV=production` is set.

Startup order (already in `server/src/server.ts`): validate env → `CREATE SCHEMA IF NOT EXISTS minutehire` → migrations → idempotent seed → isolation check (the service refuses to start if it fails) → listen on `$PORT`.

---

## 3. Environment variables (Render → Environment)

| Variable | Value / how to get it |
|---|---|
| `NODE_VERSION` | `22` (Render reads this to pick the Node version; `engines` also says `>=22`) |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | The database's **Internal** URL (Render → PostgreSQL → Connect → Internal) |
| `DB_SCHEMA` | `minutehire` |
| `DB_SSL` | `false` (the Internal URL is a private network; use `true` only with the External URL) |
| `JWT_SECRET` | New random value, at least 32 characters: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Different from local |
| `GEMINI_API_KEY` | From https://aistudio.google.com/apikey |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` (tried once after a 503/429 on the main model; same model, so it acts as a second retry) |
| `SEED_ADMIN_PASSWORD` | **Strong, new** password (at least 12 characters, not the local one) |
| `SEED_TEACHER_PASSWORD` | Strong, new password |
| `SEED_STUDENT_PASSWORD` | Strong, new password |

Do not set `PORT`: Render provides it. Write the three `SEED_*` passwords down for the submission;
the seed creates the demo accounts with them on the first start. Changing a `SEED_*` value later does
**not** change an existing account's password.

---

## 4. After the deploy

- [ ] Render logs show, in order: `migrations: 5 applied now`, `seeds: … run now`, `schema isolation: ok`, `MinuteHire API on …`.
- [ ] **Smoke test** from your machine (no AI call):
  ```bash
  SMOKE_STUDENT_PASSWORD='<prod student password>' node scripts/smoke.mjs https://<service>.onrender.com
  ```
  All 9 checks must pass. Then, once, with one real Gemini call:
  ```bash
  SMOKE_STUDENT_PASSWORD='…' node scripts/smoke.mjs https://<service>.onrender.com --with-ai
  ```
- [ ] **Isolation check including `public`** (compares with the snapshot from step 1):
  ```bash
  DATABASE_URL="$EXT_DB_URL" DB_SSL=true npm run db:verify -w server -- --public-snapshot ../public-before.txt
  ```
- [ ] **Keep-alive:** UptimeRobot (free) → HTTP(s) monitor on `https://<service>.onrender.com/health`, every 5 minutes. It also alerts you if the service goes down.
- [ ] Browser check on the Render URL (Chrome or Edge, microphone allowed):
  - Student and Teacher: voice conversation, typed fallback, history sidebar, logout.
  - Admin: both conversations visible in the logs, with request/response in the drawer; stats cards.
  - Opening another role's page shows `/forbidden`.
  - `/swagger`: Authorize with a token, then "Try it out" on `/auth/me` and `/admin/logs`.
  - `/er-diagram` shows the diagram and links back to `/swagger`.
  - Phone width (390px): login, voice page, admin table scrolls inside its box.

**If the deploy fails:** read the first `[env]` or `[startup]` line in the Render log. Most likely
causes: a missing environment variable (the message names it), the External URL used with
`DB_SSL=false`, or the service in a different region from the database.

---

## 5. Submission checklist

- [ ] Live app: `https://<service>.onrender.com` (the first request after a sleep can take about a minute)
- [ ] Swagger: `https://<service>.onrender.com/swagger` (raw spec: `/swagger.json`)
- [ ] ER diagram: `https://<service>.onrender.com/er-diagram` (PNG and SVG are in `server/src/docs/`)
- [ ] Hirely homepage (Task 1): the Vercel URL
- [ ] Repository link
- [ ] Demo credentials: `admin@`, `teacher@`, `student@minutehire.dev` with the production `SEED_*` passwords
- [ ] Notes for the reviewer:
  - Voice needs Chrome or Edge and microphone permission; typing always works.
  - Logout is stateless: the JWT stays valid until it expires (8 h), as documented in Swagger.
  - Gemini free tier: an overloaded model is retried once, then the fallback model is tried; a failure returns 502 with a Retry button, and is logged as `AI_ERROR`.
  - All data lives in the `minutehire` schema; `public` is untouched (`db:verify` result).
- [ ] Smoke test output (all checks passed) and `db:verify` output, pasted or screenshotted.
