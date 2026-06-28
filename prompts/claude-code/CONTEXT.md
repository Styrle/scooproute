# ScoopRoute — Claude Code context primer

Read this first in any Claude Code session that runs the testing or audit prompts
in this folder. It is the shared ground truth so a fresh session doesn't
re-litigate settled decisions or fight the build.

## What this is

ScoopRoute is a two-sided on-demand ice-cream marketplace. Customers drop demand
pins on a map; vendors see clustered demand, route to it, broadcast live
location, take payment, serve, and get rated. MVP (phases 0–4, tasks t01–t49) is
complete; phase 5 (t50–t58) is post-MVP, partially done (t55 PWA, t56 load).

## Stack & repo shape

- **Monorepo:** Turborepo + **npm workspaces** (`apps/*`, `packages/*`). npm with
  `legacy-peer-deps=true` (in `.npmrc`) — not pnpm/Yarn.
- **App:** `apps/web` — Next.js **14.2.35 pinned**, App Router, React 18, TypeScript (strict), Tailwind **v3**.
- **Packages:** `db` (Drizzle ORM + PostGIS schema/queries/migrations), `payments` (Stripe), `realtime` (Ably), `push` (Web Push/VAPID), `ui` (design system), `config` (tailwind preset), `maps` (MapLibre), `redis` (Upstash), `logger`.
- **Auth:** Auth.js **v5**, JWT sessions, role in the token, user resolved by **email**. Providers: Google OAuth, Resend email magic link, and a **dev-login** provider (role-based, dev only) — `signIn('dev', { role: 'customer'|'vendor' })`.
- **Data:** Postgres + **PostGIS**, Drizzle, `postgres.js` driver. Migrations in `packages/db/drizzle/000N_*.sql` (latest `0006_reviews`).
- **Third-party wrappers are env-gated and degrade to a no-op** when their key is absent (`isPaymentsConfigured()`, `isPushConfigured()`, realtime, redis). The app runs end-to-end locally with no third-party keys.

## Separated-test rule (important)

Anything meant to run **later in a pipeline** — load tests, E2E, and any heavier
test setup — lives **outside the npm workspaces** so it never enters the app's
`typecheck`/`lint`/`build` or deploys to Vercel. Precedent: the `load/` directory
(k6 suite) at the repo root. Follow it:

- k6 load suite → `load/` (already exists).
- Playwright E2E → top-level `e2e/`.
- Vitest unit/integration → top-level `tests/`.

Each gets its own `package.json` with scripts that shell out; none is added to the
`apps/*`/`packages/*` workspace globs.

## Verification routine (run before claiming a chunk done)

1. `npm run typecheck` — clean.
2. `npm run lint` — clean.
3. **Live PostGIS test of any novel SQL** (see gotchas below).
4. **Font-stubbed `next build`:** `apps/web/app/layout.tsx` imports `Quicksand` +
   `Plus_Jakarta_Sans` from `next/font/google`, which need network at build time.
   Temporarily replace those imports with stubs
   (`const quicksand = { variable: '--font-quicksand' }` etc.), run
   `DATABASE_URL="" AUTH_SECRET="ci-placeholder" npm run build`, then **restore**
   the real imports (`grep -c next/font/google apps/web/app/layout.tsx` must be `1`).

## Local PostGIS gotchas

- Migration `0000`'s quoted `"geography(Point, 4326)"` type fails in vanilla
  `psql` (works on Neon). For local tests, **hand-build the minimal tables** with
  the **unquoted** `geography(Point,4326)`.
- The custom geography column reads back as GeoJSON — never `SELECT` the raw
  `location` column via Drizzle's relational/`returning()` API in a test; select
  only the columns you need, or use `ST_AsGeoJSON`.
- `postgres.js` mis-binds raw `Date` objects through Drizzle's `sql` template —
  bind `date.toISOString()` and cast `::timestamptz` in SQL.
- Test DB URL: `postgresql://scoop:scoop@localhost:5432/scooproute`.
- Restart a dropped cluster: `pg_ctlcluster 16 main start`, then re-seed.

## Known benign build warnings (ignore)

`jose`'s Edge-runtime `CompressionStream` reference; Sentry config-rename
deprecation; webpack cache "big strings".

## The critical end-to-end flow (what "the flow" means)

1. Customer signs in (dev-login or OAuth) → lands on `/map`.
2. Customer drops a demand pin (`POST /api/requests`, writes a `geography` point).
3. Pins cluster via `ST_SnapToGrid` (0.002° cell); vendors see ranked demand zones.
4. Vendor goes online, accepts a zone (reserves its open requests).
5. Customer sees a `PayPrompt`; pays via Stripe Checkout (or the dev
   simulate-payment path) → order `pending → paid`.
6. Vendor broadcasts live location (Ably); customer sees the van approach + ETA.
7. Vendor marks the stop complete → order `fulfilled`, customer notified.
8. Customer rates the van (t49); vendor can refund a paid order (t48); vendor
   exports sales CSV (t46).

Key files: customer map `apps/web/app/(customer)/map/MapView.tsx`; vendor zone
`apps/web/app/vendor/demand/zone/page.tsx`; orders queries
`packages/db/src/queries/orders.ts`; API routes under `apps/web/app/api/*`.
