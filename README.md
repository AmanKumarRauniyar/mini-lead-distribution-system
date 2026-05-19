# Mini Lead Distribution System

Production-style lead routing platform: mandatory provider rules, fair **round-robin** allocation, PostgreSQL-backed state, serializable transactions for concurrency, idempotent webhooks, and a real-time provider dashboard via **Server-Sent Events (SSE)**.

## Stack

- **Next.js 15** (App Router) + TypeScript + Tailwind CSS
- **PostgreSQL** + **Prisma ORM**
- **SSE** for live dashboard updates
- **Vercel**-compatible deployment (with PostgreSQL add-on / external DB)

## Quick start

### 1. Prerequisites

- Node.js 20+
- Docker (optional, for local Postgres) or any PostgreSQL instance

### 2. Environment

```bash
cp .env.example .env
```

Set `DATABASE_URL` to your PostgreSQL connection string, for example:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/mini_led?schema=public"
```

### 3. Database

Start Postgres (Docker):

```bash
docker compose up -d
```

Push schema and seed:

```bash
npm install
npm run db:push
npm run db:seed
```

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Route | Purpose |
|-------|---------|
| `/request-service` | Public lead submission form |
| `/dashboard` | Live provider quota & assignments (SSE) |
| `/test-tools` | Quota reset, idempotent webhook test, 10 concurrent leads |

## API

### `POST /api/leads`

Creates a lead and assigns **exactly 3** providers in one database transaction.

```json
{
  "customerName": "Jane Doe",
  "phone": "+15551234567",
  "city": "Austin",
  "description": "Need help",
  "serviceId": "<cuid>"
}
```

- **409** if duplicate `(phone, serviceId)` — enforced by DB unique constraint
- **422** if mandatory provider has no quota or fair pool cannot fill remaining slots

### `POST /api/webhooks/reset-quota`

Idempotent monthly quota reset.

```json
{ "eventKey": "billing-cycle-2026-05" }
```

- First call with a given `eventKey`: resets each provider’s `remainingQuota` to its `monthlyQuota`
- Subsequent calls with the same key: **success, no-op** (record in `WebhookEvent`)

### `GET /api/events`

SSE stream — initial snapshot plus updates on lead assignment, quota change, or reset.

## Allocation algorithm

Every lead receives **exactly 3** assignments.

### Mandatory rules (always first)

| Service | Mandatory providers |
|---------|---------------------|
| Service 1 | Provider 1 |
| Service 2 | Provider 5 |
| Service 3 | Provider 1 **and** Provider 4 |

Mandatory providers must have `remainingQuota > 0` or the lead is rejected.

### Fair round-robin (fills remaining slots)

| Service | Pool (rotation order) |
|---------|------------------------|
| Service 1 | Provider 2 → 3 → 4 |
| Service 2 | Provider 6 → 7 → 8 |
| Service 3 | Provider 2 → 3 → 5 → 6 → 7 → 8 |

- **No randomness** — deterministic pool walk only
- **Service 1 & 2 (two fair slots):** sliding window — the next lead’s first fair pick **overlaps** the previous lead’s last fair pick (e.g. Service 1: lead 1 → 2,3; lead 2 → 3,4; lead 3 → 4,2; lead 4 → 2,3)
- **Service 3 (one fair slot):** classic rotation — each new lead’s fair pick starts at the pool index **after** the previous fair pick
- Cursor persisted in `AllocationState.lastAssignedProviderIndex` (index of the **last** fair pick committed for that service; `-1` before any lead)
- Skips providers with zero quota or already assigned to this lead
- Survives server restarts (state in PostgreSQL only)

Golden-path check: `npm run verify:allocation`

Implementation: [`lib/allocation.ts`](lib/allocation.ts)

## Reliability guarantees

The system is designed to uphold the following guarantees. Each is enforced at the **database** layer where possible, with **transactional application logic** as a second line of defense.

| Guarantee | Enforcement |
|-----------|-------------|
| **No duplicate provider assignment per lead** | `UNIQUE(lead_id, provider_id)` on `lead_assignments` (`lead_assignments_lead_provider_unique`). In-memory `Set` during allocation prevents double-pick before insert. `P2002` mapped to HTTP 409 in [`lib/allocation.ts`](lib/allocation.ts). |
| **No provider quota overflow** | `updateMany({ where: { remainingQuota: { gt: 0 } }, data: { decrement: 1 } })` — decrement only if quota remains. Optional PostgreSQL `CHECK (remaining_quota >= 0)` via [`prisma/sql/postgresql-checks.sql`](prisma/sql/postgresql-checks.sql). |
| **No duplicate webhook processing** | `UNIQUE(event_key)` on `webhook_events`. Serializable transaction + `SELECT … FOR UPDATE` on key, then insert-first claim in [`lib/webhook.ts`](lib/webhook.ts). Concurrent duplicates get `P2002` → `alreadyProcessed: true` with **no** second reset. |
| **Deterministic provider rotation** | Fixed mandatory rules + ordered fair pools in `SERVICE_ALLOCATION_CONFIG`. Fair picks via `pickProvidersRoundRobin()` — sliding window for multi-slot services, single-slot advance for Service 3; **no randomness**. |
| **Serialization conflicts** | `P2034` retried with backoff on lead creation and webhook reset; exhausted retries surface as HTTP 503 (allocation) or propagate webhook error. |
| **Database-persistent allocation state** | `allocation_states.last_assigned_provider_index` per `service_id`. Cursor survives restarts; not held in memory or JSON files. |
| **Transaction-safe lead distribution** | Single `prisma.$transaction` wraps: lead insert → mandatory assign → fair assign → cursor update → assignment rows → quota decrements. All commit or all roll back. |

### Concurrency controls (supporting the guarantees)

Lead creation and webhook reset use:

- `isolationLevel: Serializable` (PostgreSQL)
- **Limited retries** on `P2034` (serialization failure / deadlock) with small backoff
- `SELECT … FOR UPDATE` on `allocation_states` and affected `providers` (providers locked in sorted `id` order to reduce deadlocks)

Under concurrent load (e.g. **Test Tools → Generate 10 leads**), the stress report verifies `totalQuotaDecremented === succeeded × 3`.

## Concurrency handling

See [Reliability guarantees](#reliability-guarantees) for the full matrix. In short, parallel `POST /api/leads` requests cannot corrupt quota, skip fairness, or assign the same provider twice to one lead.

Use **Test Tools → Generate 10 leads instantly** or `POST /api/test/concurrent-leads` to validate quota sums after a burst.

## Webhook idempotency

See [Reliability guarantees](#reliability-guarantees) — webhook section. Reset flow:

1. Begin Serializable transaction
2. `FOR UPDATE` lookup on `event_key`; if present → `alreadyProcessed: true`
3. Insert `WebhookEvent`; on success → `UPDATE providers SET remaining_quota = monthly_quota` (each row restored to **its own** monthly cap)
4. Commit (or roll back entirely on failure)

Duplicate deliveries with the same `eventKey` always return success but apply the reset **at most once**.

## Realtime (SSE)

- [`lib/realtime.ts`](lib/realtime.ts) — in-process `EventEmitter` fan-out (ephemeral; not used for allocation state)
- [`app/api/events/route.ts`](app/api/events/route.ts) — streams JSON snapshots to browsers
- Dashboard subscribes via `EventSource` and replaces UI on each event

**Note:** On multi-instance/serverless deployments (e.g. Vercel), in-process SSE only reaches clients connected to the same instance. For production multi-node setups, use Redis pub/sub or similar. Single-instance `next dev` / one Node process works fully.

## Database schema

PostgreSQL tables use **snake_case** (`leads`, `providers`, `allocation_states`, etc.) with indexes tuned for dashboard and allocation queries.

| Model | Purpose |
|-------|---------|
| `Service` | Service catalog |
| `Provider` | Quota + assignments |
| `Lead` | Customer requests |
| `LeadAssignment` | Lead ↔ provider links |
| `AllocationState` | Round-robin cursor per service |
| `WebhookEvent` | Idempotent webhook ledger |

**Constraints:** `UNIQUE(phone, service_id)`, `UNIQUE(lead_id, provider_id)`, `UNIQUE(event_key)`.

Optional DB-level CHECK constraints (quota bounds, rotation index). **Idempotent** SQL — safe to re-run:

```bash
npm run db:constraints
```

Or: `psql "$DATABASE_URL" -f prisma/sql/postgresql-checks.sql`

## Deploying to Vercel

1. Provision **PostgreSQL** (Vercel Postgres, Neon, Supabase, etc.)
2. Set `DATABASE_URL` in project environment variables
3. Run migrations: `npx prisma migrate deploy` (CI or manual)
4. Seed production once if needed: `npx prisma db seed`
5. Deploy; `postinstall` runs `prisma generate`

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` | Generate Prisma client + production build |
| `npm run db:push` | Push schema to database |
| `npm run db:migrate` | Create/apply migrations (dev) |
| `npm run db:seed` | Seed services, providers, allocation state |
| `npm run db:constraints` | Apply optional PostgreSQL CHECK constraints (idempotent) |
| `npm run verify:allocation` | Golden-path round-robin verification (no DB required) |
| `npm run verify:requirements` | DB integration (needs seed). If you see `prisma:error` for unique `(phone, service_id)` or Serializable conflicts, that is expected noise from the duplicate test and concurrent leads—the script still passes when it prints `requirements-check: OK`. |

## Project structure

```
lib/
  allocation.ts   # Lead distribution & round-robin
  webhook.ts      # Idempotent quota reset
  realtime.ts     # SSE broadcast bus
  db.ts           # Prisma singleton
  validation.ts   # Zod schemas
app/
  request-service/   # Public form
  dashboard/         # SSE dashboard
  test-tools/        # Webhook & concurrency tools
  api/
    leads/
    webhooks/reset-quota/
    events/          # SSE
    services/
    dashboard/
prisma/
  schema.prisma
  seed.ts
```

## License

MIT
