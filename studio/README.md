# Huzeku AI Studio

A full-stack multi-agent workspace added alongside the original animation library. The original `library/`, `downloads/` and catalog data remain untouched.

## Architecture

- **Frontend:** Next.js App Router, React, TypeScript, responsive monochrome UI.
- **Backend:** Node.js route handlers. Every protected API route validates the signed HttpOnly session.
- **Database:** Prisma + SQLite for a persistent single-node deployment. User, project, task, agent, key metadata, messages, workflow runs, audits, code artifacts, notifications and usage events are persisted.
- **AI providers:** OpenAI-compatible IISHKO Gateway at `https://api.iishko.com/v1` (four separately encrypted key slots) and a separate Groq connection at `https://api.groq.com/openai/v1`.
- **Workflow:** Supervisor plan → Designer specification → Supervisor gate → Coder → Tester → Supervisor review → bounded revision loop → optional independent Groq audit.
- **Sandbox:** optional isolated Docker execution with no network, read-only root, memory/CPU/PID caps and a hard timeout. It is disabled by default.
- **Motion assets:** copied into `src/components/motion/` from this repository's React Bits Thought Line / Agent Gate and Magic UI Animated List components; the originals remain in `library/`.

## Amvera deployment

For a personal single-owner deployment, use the repository-root Dockerfile and [Amvera deployment guide](../deploy/amvera/README.md). Amvera does not support Docker Compose; this project is deployed as one Docker container. The configuration mounts its persistent Data storage at `/data`, stores SQLite at `/data/studio.db`, and exposes container port 3000 through `amvera.yaml`. Add runtime secrets in the Amvera application settings, keep one application replica, and leave Sandbox disabled. Do not store runtime data under `/app`, because that directory is replaced during deployment.

## Start locally

Requirements: Node.js 20.11+, npm, and a persistent writable disk for SQLite.

```bash
cd studio
cp .env.example .env
```

Set at least `AUTH_SECRET`, `API_KEY_ENCRYPTION_KEY`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env`. The encryption key must be 32 random bytes encoded as base64:

```bash
openssl rand -base64 32
```

Then:

```bash
npm install
npm run dev
```

The dev command pushes the Prisma schema, creates the first owner account if the admin environment variables are set, then starts Next.js on port 3000. Open http://localhost:3000.

To create or rotate the owner password later:

```bash
npm run create-admin
```

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `DATABASE_URL` | Yes | SQLite file URL; default example is `file:./dev.db` relative to `prisma/schema.prisma`. |
| `AUTH_SECRET` | Yes | HMAC key for signed seven-day sessions; use a unique 32+ character secret. |
| `API_KEY_ENCRYPTION_KEY` | Yes | 32-byte base64 or 64-character hex key for AES-256-GCM encrypted provider credentials. |
| `ADMIN_EMAIL` | First run | Initial owner account email. |
| `ADMIN_PASSWORD` | First run | Initial owner password; minimum 12 characters. |
| `IISHKO_BASE_URL` | No | Defaults to `https://api.iishko.com/v1`. |
| `IISHKO_API_KEY` | No | Optional legacy single-key fallback; prefer the four encrypted UI slots. |
| `GROQ_API_KEY` | No | Optional Groq environment key; a key can instead be stored encrypted in Settings. |
| `GROQ_MODEL` | No | Default Groq model identifier. |
| `SANDBOX_ENABLED` | No | Must be explicitly set to `true` to enable Docker execution. |
| `SANDBOX_IMAGE` | No | Docker image tag; defaults to `motion-huzeku-sandbox:local`. |
| `SANDBOX_TIMEOUT_MS` | No | Sandbox wall-clock timeout, clamped to 1–12 seconds. |
| `APP_URL` | No | Canonical URL for reverse-proxy deployment. |

## IISHKO key slots

Open **Settings → AI Providers** and enter each key in KEY 1–4. Secrets are encrypted with AES-256-GCM before storage. The API only returns masked hints and key status. Set the routing mode to automatic, manual, or balanced. A successful `/models` check proves that the key can read the model catalogue; it does **not** prove entitlement to every individual model route. A model route becomes verified only when a real completion request succeeds. Authentication, entitlement and quota errors can trigger one fallback to a different configured slot; the same request is never broadcast to all keys.

The 23 model entries and reference prices are loaded from `config/iishko-models.json`, copied from the supplied `iishko-models.json`. The rates are base USD-per-million-token references before group multipliers. The supplied source explicitly marks route access as unverified and unknown prices as null. Final provider billing may differ. Unknown prices stay unknown; hard budget protection blocks a request whose model price is unknown.

## Groq connection

Groq is independent from IISHKO. Set `GROQ_API_KEY` and `GROQ_MODEL`, or enter a Groq key in Settings. Model-list checks use `GET https://api.groq.com/openai/v1/models`; chat completions use `POST https://api.groq.com/openai/v1/chat/completions`. Groq documentation: https://console.groq.com/docs/api-reference

## Sandbox

The code runner is disabled until Docker has been installed and configured. From this directory:

```bash
docker build -t motion-huzeku-sandbox:local ./sandbox
```

Then set `SANDBOX_ENABLED=true`. The API never evaluates submitted code inside the Next.js process. The runner container is started without network access, host mounts, Linux capabilities or writable root filesystem, and is bounded by memory, CPU, PID and time limits. Run only on a host where the Docker daemon is controlled by the application operator.

## Cost and timing semantics

Every completion records provider, agent, model, key slot (never the raw key), provider-reported or estimated tokens, start/end timestamps and duration. IISHKO costs use the catalog's base rates; these are marked as reference-rate costs, not a vendor invoice. When token usage is not returned, token counts are estimated from character lengths and visibly marked estimated. Groq costs remain unknown unless a verified tariff is added. Costs are never displayed as $0 when pricing is unknown.

Budget thresholds are checked before provider calls and stop further paid calls when hard-stop mode is enabled. The preflight reserves estimated input tokens plus configured maximum output tokens at the catalog rate. Reservations for task/day/month limits are created in a serializable database transaction, so concurrent requests include each other's active reservations. A reservation is released after its usage event is persisted. If a provider has already returned a potentially billable response but usage accounting fails, the reservation is retained until its one-hour expiry to avoid releasing capacity after a possible charge. Expired reservations are cleaned during a later reservation request. Because provider multipliers and actual billing may differ, the local tracker is an estimate rather than a financial ledger.

## Current limitations

- Workflow requests still run synchronously in a Node.js request. A four-minute execution deadline aborts active provider requests. When the workflow list is requested, stale `RUNNING` rows older than the deadline plus 30 seconds are recovered as `BLOCKED`; the workflow and active task status changes are atomic, and concurrent recovery requests cannot duplicate the transition or its notification. Recovery is request-triggered, not a background worker. Use a persistent Node host with an appropriate request timeout; a durable distributed queue/worker is not included yet.
- Chat replies are returned after each agent finishes; partial tokens are not streamed and users cannot cancel a running request from the UI. Each workflow has an internal four-minute deadline propagated to provider HTTP requests through `AbortSignal`.
- The database schema is SQLite and targets a single persistent Node instance. Do not deploy it on an ephemeral filesystem or horizontally scale it without migrating to PostgreSQL and adding shared job/rate-limit infrastructure.
- The sandbox currently executes JavaScript only. It requires Docker installed on the same host and the runner image built before use.
- File workspace stores text/code artifacts and their versions in the database. It is not a mounted arbitrary repository filesystem and does not yet create Git commits or apply patches to the checked-out project.
- QA reports can propose test plans, but automated browser/API test execution is not wired into the agent workflow.
- Provider route entitlements, per-key group multipliers and the exact IISHKO `/models` behaviour must be confirmed with real account credentials at runtime. No external API check can be claimed before keys are configured.

## Verification

A GitHub Actions workflow under `.github/workflows/studio-ci.yml` installs dependencies, generates Prisma Client, runs TypeScript and unit checks, then builds the Next.js application on pushes and pull requests affecting `studio/`.

Rate limiting uses persistent database-backed fixed windows for login, chat, workflow, audit and provider-check endpoints. The configured thresholds are enforced server-side and return HTTP 429 after the bucket is exhausted.

## Scripts

- `npm run dev` — schema sync, seed owner, local dev server.
- `npm run build` — generate Prisma client and build Next.js.
- `npm run start` — schema sync, seed owner, production server.
- `npm run typecheck` — TypeScript check.
- `npm run create-admin` — create/update owner account using environment credentials.
- `npm test` — Vitest. The default local suite runs 17 unit tests across five files: four for token-cost calculations, six for optional Groq audit and workflow deadline/error handling, three for budget-capacity arithmetic, and four provider transport/accounting tests using mocked `fetch`. CI sets `RUN_DB_INTEGRATION_TESTS=true` and runs three additional SQLite integration tests: concurrent budget reservation plus two stale-workflow recovery cases, for 20 tests total. The provider tests do not call live external APIs; live provider/account integration tests are not included.
