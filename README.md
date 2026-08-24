# ScoopRoute

On-demand, two-sided ice cream marketplace. Customers drop a "request a scoop" pin and watch a van approach; vendors see where demand is clustering and route to it.

This repo is a **Turborepo + npm workspaces** monorepo. **Phase 0 (foundations, t01–t11) is complete in code**: monorepo + Next.js, the Sundae Modernism theme and UI kit, Postgres + PostGIS data layer, Auth.js with role-guarded routing, CI/CD, and error tracking + logging. The tasks that depend on external accounts (Neon, Upstash, Cloudflare, Sentry) are wired up and waiting only on credentials. MVP scope is phases 0–4. **Phase 1 (Customer MVP) is nearly complete** — map + swappable provider (t12), geolocation (t13), cone markers (t14), address search (t15), the Request-a-Scoop flow → PostGIS (t16/t17), and bottom navigation (t19) are in. Only high-demand zone display (t18) remains.

## Stack

- **Next.js 14.2** (App Router) + **TypeScript** (strict) — one app, role-split route groups for customer and vendor
- **Tailwind CSS 3.4**, themed from `DESIGN.md` via a shared preset in `@scooproute/config`
- **Sundae Modernism UI kit** in `@scooproute/ui` (Quicksand headings, Plus Jakarta Sans body, large radii, soft ambient shadows, pill buttons)
- **Turborepo** task runner

## Layout

```
scooproute/
├─ apps/
│  └─ web/                      # Next.js app (customer + vendor)
│     └─ app/
│        ├─ page.tsx            # landing / role split        →  /
│        ├─ login/              # sign-in (Google, email, dev) →  /login
│        ├─ api/auth/[...nextauth]/  # Auth.js route handlers
│        ├─ (customer)/map/     # customer map (role: customer) →  /map
│        ├─ vendor/dashboard/   # vendor dashboard (role: vendor) → /vendor/dashboard
│        └─ styleguide/         # UI-kit showcase             →  /styleguide
│     ├─ auth.ts                # Auth.js (adapter + providers, Node)
│     ├─ auth.config.ts         # edge-safe config + route guard
│     ├─ middleware.ts          # role-guarded routing (t09)
│     ├─ lib/, types/           # role config, guards, session types
│     ├─ wrangler.jsonc         # Cloudflare Worker config (bindings, cron trigger)
│     └─ worker/                # Worker entrypoint: OpenNext fetch + cron scheduled
├─ packages/
│  ├─ config/                   # Tailwind preset + tokens.css (design tokens)
│  ├─ ui/                       # shared components (Button, Card, Input, Chip, MeltingScoopBar)
│  ├─ db/                       # Drizzle schema + PostGIS migrations + seed (Postgres)
│  ├─ redis/                    # Upstash Redis client (presence + demand counters)
│  ├─ logger/                   # zero-dependency structured (JSON) logger
│  ├─ push/                     # Web Push (VAPID) over WebCrypto — no dependencies
│  └─ maps/                     # swappable map provider wrapper (MapLibre GL)
├─ docs/DEPLOY_CLOUDFLARE.md    # Cloudflare Workers deployment runbook
├─ .github/workflows/ci.yml     # lint + typecheck + build on every PR
├─ vercel.json                  # legacy Vercel build config (superseded by Cloudflare)
├─ turbo.json
├─ tsconfig.base.json
└─ package.json                 # npm workspaces
```

Coming next: high-demand zone display (`t18`) closes out Phase 1, then on to **Phase 2 — Vendor core**.

## Request a Scoop (t16/t17)

The customer taps **Request a Scoop**, picks flavours + quantity, and the map-centre pin marks where the request lands. `POST /api/requests` validates the payload (zod), resolves the signed-in user to a real `users` row **by email** (so the dev-login user maps to the seeded customer and the FK holds for every sign-in method), and inserts a `geography(Point,4326)` demand pin into PostGIS with a 30-minute TTL. `GET /api/requests` returns the caller's live pins (reading the point back via `ST_AsGeoJSON`). Placing a request needs a reachable `DATABASE_URL`; the UI and API typecheck and build without one.

## Maps

Map rendering lives in `@scooproute/maps` so the provider stays swappable — components import `<ScoopMap>`, never `react-map-gl`/`maplibre-gl` directly. Tiles come from **MapTiler's free tier** when `NEXT_PUBLIC_MAPTILER_KEY` is set, and fall back to MapLibre's keyless demo style otherwise, so the map renders in local dev with no key. The map is loaded client-side only (via `next/dynamic`), keeping the ~200 kB maplibre bundle out of the initial server payload.

## CI/CD & deployment

`.github/workflows/ci.yml` runs install → lint → typecheck → build on every push to `main` and every PR (Node 22).

**Deployment targets Cloudflare Workers** via [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare). In the Workers Build settings keep **Root directory** at the repo root (npm workspaces install there), set the build command to `npm run cf:build` and the deploy command to `npx wrangler deploy -c apps/web/wrangler.jsonc`. Secrets go in with `wrangler secret put`; `NEXT_PUBLIC_*` values must be build-time env vars because they are inlined into the client bundle. Full runbook, including the cron and bundle-size notes: **[docs/DEPLOY_CLOUDFLARE.md](docs/DEPLOY_CLOUDFLARE.md)**.

```bash
npm run cf:build      # next build + OpenNext bundle
npm run cf:preview    # run the real Worker locally in workerd
npm run cf:deploy     # build + deploy
```

`vercel.json` is left in place but superseded — if a Vercel deployment stays live, disable its `crons` block so the jobs don't run twice.

## Observability

Error tracking uses **Sentry**, split by runtime: `@sentry/nextjs` covers the browser (`instrumentation-client.ts`) plus a `global-error` boundary, and `@sentry/cloudflare` wraps the Worker in `apps/web/worker/index.ts` for server-side errors. The Node Sentry SDK is deliberately not loaded — it cannot run on workerd and cost ~1 MB gzipped of the Worker's 3 MB budget. It all stays a no-op until `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` are set; source-map upload additionally needs `SENTRY_ORG` / `SENTRY_PROJECT` / `SENTRY_AUTH_TOKEN`. Structured logging is the `@scooproute/logger` package — JSON lines, level via `LOG_LEVEL`.

## Auth & roles (Auth.js v5)

Sign-in uses Auth.js with the Drizzle adapter and a **JWT session strategy**, so the user's `role` rides in the session token and edge middleware can guard routes without a DB round-trip. Providers are enabled only when their env vars are present:

- **Google OAuth** — set `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`.
- **Email magic links (Resend)** — set `AUTH_RESEND_KEY` / `EMAIL_FROM`.
- **Dev login** — auto-enabled when `NODE_ENV !== 'production'`. Lets you sign in as a customer or vendor with one click (no provider or DB needed) so you can exercise role-guarding immediately. Never active in production.

`AUTH_SECRET` is always required (`npx auth secret`) — except in demo mode, which never calls Auth.js at all (see [Demo mode](#demo-mode-app_modedemo)). Customer routes (`/map`, …) require role `customer`; everything under `/vendor` requires role `vendor`. Guarding is enforced in `middleware.ts` (edge) and again server-side via `requireRole()` in each surface's layout.

## Demo mode (`APP_MODE=demo`)

Set `APP_MODE=demo` and the app runs as a clickable prototype — **including from a
production deployment**. Route guards accept a role cookie instead of a session and
every read is served from fixtures, so a developer or stakeholder can open either
surface with no account, no auth provider and no database.

- The home page, `/login` and `/signup` gain a **Vendor dashboard** / **Customer app**
  button that drops you straight into that surface. The real providers are hidden —
  none of them can work without a secret and a database.
- A banner across the top of both surfaces says the data is sample data, and offers
  "View as vendor/customer" and "Exit demo".
- Edits stick while the server is up (menu items, prices, favourites, pins, messages,
  presence, truck details) but are held in memory only — a restart, a redeploy or
  "Exit demo" resets everything to the shipped fixtures. Demo mode shows the product;
  it never stores anyone's data.
- `/api/demo/enter` and `/api/demo/exit` return **404** in any other mode, and a
  leftover demo cookie is ignored — flipping back to `live` restores normal auth
  with no other change.

Where to set it:

| Where             | How                                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| Local dev         | `APP_MODE=demo` in the root `.env` (loaded by `apps/web/next.config.mjs`)                           |
| Cloudflare deploy | the same root `.env` **and** `vars.APP_MODE` in `apps/web/wrangler.jsonc`, then `npm run cf:deploy` |

Both are needed for a deploy: the marketing page is prerendered, so its demo button is
decided at build time (root `.env`), while every guarded page and route reads the
Worker var at request time. Everything else follows from the Worker var alone.

The fixtures, the demo session and the in-memory store all live in
[`apps/web/lib/demo/`](apps/web/lib/demo); every branch that reads them is behind an
`isDemoMode()` check, so the live code path is untouched.

## Data layer (Postgres + PostGIS)

The `@scooproute/db` package uses **Drizzle ORM** over **postgres.js** against a Neon Postgres database with the PostGIS extension. Geospatial columns use `geography(Point, 4326)` with GiST indexes; the geo query helpers (`makePoint`, `withinMeters`, `distanceMeters`, `asGeoJSON`) live in `packages/db/src/geo.ts`.

To stand it up, copy `.env.example` to `.env` and fill in `DATABASE_URL` (a Neon **pooled** connection string) and the Upstash Redis values, then:

```bash
npm run db:migrate    # applies migrations; the first one enables PostGIS
npm run db:seed       # optional sample data
npm run db:aggregate  # run one demand-aggregation pass (t37) against the DB
npm run db:cleanup    # run one presence + stale-pin cleanup pass (t41)
npm run db:studio     # browse data in Drizzle Studio
npm run db:generate   # regenerate migrations after editing the schema
```

## Getting started

Requires Node ≥ 18.18 and npm.

```bash
npm install
npm run dev          # http://localhost:3000  (try /styleguide to see the UI kit)
```

## Scripts (run from the repo root)

| Command             | What it does                      |
| ------------------- | --------------------------------- |
| `npm run dev`       | Start the web app in dev mode     |
| `npm run build`     | Production build (all workspaces) |
| `npm run lint`      | ESLint (Next) + type-based checks |
| `npm run typecheck` | `tsc --noEmit` across workspaces  |
| `npm run format`    | Prettier write                    |

## Design system

`DESIGN.md` is the source of truth for the visual language. `packages/config/tailwind-preset.js` encodes its colours, type scale, radii, spacing and ambient shadows; keep the two in sync. The palette is a light "Creamy Vanilla" theme only (no dark mode yet).

## Demand aggregation worker (t37)

A scheduled job materialises live demand into the `demand_zones` table. Each pass runs the **same `ST_SnapToGrid` clustering the app shows live** (so the snapshot ranking matches the map and list), then writes one row per zone, all sharing that pass's `computed_at`. The table is append-only history: the newest `computed_at` is the current ranking, and rows sharing a `cell_key` across passes form a zone's demand trend over time — durable history that backs the demand-trend chart (t28) without each client re-clustering. Old snapshots are pruned past a retention window so the table stays bounded.

- **Hosted:** a Cloudflare Cron Trigger (see `apps/web/wrangler.jsonc`, every 2 minutes) fires the Worker's `scheduled` handler, which calls `GET /api/cron/aggregate-demand`. The route is guarded by `CRON_SECRET` (the handler attaches it as a Bearer token); with no secret set it's open only outside production, so a misconfigured prod deploy fails closed. After persisting the snapshot it publishes one `demand:feed` update over Ably (a no-op without `ABLY_API_KEY`).
- **Local / any scheduler:** `npm run db:aggregate` runs a single pass.
- **Reads:** `getLatestDemandSnapshot()` returns the current ranking; `getZoneSnapshotTrend({ point, hours })` returns a zone's trend from history, in the same `DemandTrendPoint` shape as the live t28 trend.

> Cloudflare Cron Triggers run at 1-minute granularity on every plan, so the 2-minute schedule works as written. `npm run db:aggregate` still drives one pass locally.

## Presence & stale cleanup (t41)

Presence is durable in `vendor_profiles.is_online` (mirrored into a Redis online set), but a vendor who closes their tab or loses signal would otherwise stay "online" forever. Two mechanisms keep it honest:

- **Heartbeat.** While online, the portal pings `POST /api/vendor/heartbeat` every 30s to bump `last_seen_at` — independent of GPS, so an online-but-not-broadcasting vendor stays fresh. `getOnlineVans()` only returns vans whose heartbeat is within a stale window (default 120s), so the customer map self-heals between cleanup passes.
- **Cleanup job.** The same Cron Trigger also calls `GET /api/cron/cleanup` (`CRON_SECRET`-guarded, same as t37). `runStaleCleanup()` flips vendors with a lapsed/absent heartbeat offline and expires `requested` demand pins past their TTL (or untimed pins older than a hard ceiling), then evicts the dropped vendors from the Redis online set. `npm run db:cleanup` runs one pass locally.

## Messaging & push (t39 / t38)

**In-app messaging (t39).** A `messages` table backs lightweight customer↔vendor threads. A conversation is the `(customer, vendor)` pair; sending is gated on a real link (a matched request from t30, or an existing thread), so chat maps to an actual interaction. `POST /api/messages` persists, broadcasts to the pair's Ably channel, and notifies the other side; `GET /api/messages` returns the conversation list, or a single thread (`?with=`) which also clears the reader's unread badge. Both surfaces (`/messages`, `/vendor/messages`) share a master-detail UI that loads history and streams live updates, deduping by id.

**Push notifications (t38).** Web Push (VAPID) lives behind `@scooproute/push`, env-gated like the realtime gateway — with no keys it degrades off and the opt-in UI hides itself. `GET /api/push/config` exposes the public key at runtime; `POST /api/push/{subscribe,unsubscribe}` manage a user's per-browser subscriptions (`push_subscriptions` table). A push-only service worker (`public/sw.js`) shows the notification and focuses/opens the right page on click (full PWA shell is t55). Triggers: accept-route (t30) fans out "a van is on the way" to matched customers, and a new message notifies the recipient. Dead subscriptions (404/410) are pruned on send. Generate keys with `npx web-push generate-vapid-keys`.

## Live tracking: ETA banner & stop completion (t35 / t40)

**Approaching banner (t35).** On the customer map, a banner subscribes to the user's personal realtime channel (`/api/me` resolves their id). When a vendor accepts their area (t30 'accepted'), it appears and tracks that van's live position (its t34 channel, seeded from `/api/vans`), showing a live ETA — straight-line distance ÷ an assumed street speed, refreshed as the van moves, switching to "arriving now" inside ~150 m. A t40 'arrived' event flips it to an arrival message. It's dismissable and silent without realtime.

**Mark stop complete (t40).** From a zone the vendor has reserved (t30), `POST /api/vendor/zones/complete` flips that vendor's matched requests in the cell to `fulfilled`. The button settles into a cherry-red "done" state with a checkmark (DESIGN.md), and each served customer gets an 'arrived' realtime event plus a push that their van has arrived.

With these, **Phase 3 (the real-time loop, t33–t41) is complete** — gateway, live van location, demand aggregation, customer tracking + ETA, notifications, messaging, stop completion, and presence/cleanup.

## Phase 1 polish: history, favourites, friendly states (t20 / t21 / t22)

- **Request history (t20).** The History tab lists a customer's past requests across all statuses (live, van coming, served, expired, cancelled) newest-first, each with a friendly outcome badge and relative time.
- **Favourites (t21).** A generic `favourites` table holds saved flavours and saved vans. Favourite flavours pre-select in the Request-a-Scoop sheet for one-tap re-request; vans are saved from the map popup's heart toggle and listed on the Favourites tab with their live online state. `/api/favourites` does GET/POST/DELETE; saves are idempotent.
- **Friendly states (t22).** A shared `EmptyState` gives history, favourites, and the map consistent on-brand empty and error states (including a gentle "no vans nearby" hint), alongside the existing geolocation permission banners.

## Payment model (t42 — decided)

**The MVP takes payment in-app via Stripe** (not pay-on-arrival). A request stays a demand _signal_; once a van is matched, the order is paid in the app. This is the gating Phase 4 decision and drives the order flow — t43 (Stripe integration), t44 (order lifecycle), t47 (receipts) come next.

## Payments & order lifecycle (t43 / t44)

**Stripe integration (t43).** Payments live behind `@scooproute/payments`, env-gated like the other wrappers — with no `STRIPE_SECRET_KEY` the app still runs and ordering uses a dev "simulate payment" path (never in production). `POST /api/orders` prices a matched request (quantity × the vendor's in-stock menu average), creates a pending order, and returns a hosted **Stripe Checkout** URL to redirect to. `POST /api/webhooks/stripe` verifies the signature and, on `checkout.session.completed`, marks the order paid (idempotent — safe against Stripe retries) and notifies the customer. Set `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` to enable.

**Order lifecycle (t44).** An `orders` table (one per request via a unique `request_id`) tracks payment/fulfilment: `pending → paid → fulfilled`, plus `cancelled`/`refunded`. A request stays a demand signal until a van accepts it; the customer then sees a "pay for your scoop" prompt on the map, pays via Checkout, and the webhook confirms. Completing the stop (t40) flips the paid order to `fulfilled`. The `/api/orders/payable` endpoint drives the prompt, and `/orders/success` confirms the Checkout return (a full receipt is t47).

## Earnings & receipts (t45 / t47)

**Earnings dashboard (t45).** `/vendor/earnings` reads the `orders` table for paid/fulfilled totals today vs yesterday (UTC day boundaries), with order counts and a delta, plus a melting-scoop progress bar against a daily goal (default £150). Added to the vendor sidebar.

**Receipts + confirmation (t47).** The Checkout return page (`/orders/success?session_id=…`) resolves the order by Stripe session (scoped to the signed-in customer) and renders a receipt, showing "Confirming" until the webhook lands. The customer **History** tab gained a "Your orders" section listing every paid/fulfilled/refunded order — vendor, item, amount, date, status — as the durable record. Both surfaces share a `ReceiptList` renderer.

## Phase 4 complete — MVP shipped (t42–t49)

The full transaction loop is in. Earlier in Phase 4: payment model decided (in-app Stripe, t42), Stripe Checkout integration (t43), the `orders` lifecycle (t44), the earnings dashboard (t45) and receipts (t47). This chunk closed the remaining three:

- **t46 — sales report / CSV export:** a `/vendor/sales` page with a per-flavour rollup, a recent-orders list and total/avg-order tiles, plus `GET /api/vendor/sales/export` streaming a vendor-scoped, RFC-4180 CSV. `getVendorSalesReport` counts only paid + fulfilled toward takings; refunded orders are listed but excluded from the money totals.
- **t48 — cancel / refund:** `@scooproute/payments` gained `createRefund` (env-gated like the rest). Customers can **withdraw** a live or matched request (`POST /api/requests/[id]/cancel`), which flips the request to `cancelled`, clears its matched vendor, and voids any still-pending order in one transaction. Vendors **refund** a paid order (`POST /api/vendor/orders/[id]/refund`) — a real Stripe refund against the PaymentIntent when configured, a dev path otherwise — moving the order to `refunded` and notifying the customer. Both transitions are status-gated (a fulfilled order can't be refunded; a paid order can't be silently cancelled).
- **t49 — rate & review:** a new `reviews` table (migration `0006_reviews.sql`, one review per fulfilled order, `rating` 1–5 enforced by a DB CHECK). Customers rate a served scoop from the History tab (`POST /api/orders/[id]/review`); receipts carry `reviewable` / `rating` so the star widget shows only on served-and-unrated orders. Reviews aggregate into a vendor reputation summary (`getVendorRatingSummary`) shown on the vendor profile with fractional-fill stars.

**Phases 0–4 are now all complete (t01–t49) — the MVP is feature-complete.** Phase 5 (t50–t58: smart routing, predictive demand, analytics, launch hardening) is the remaining post-MVP stretch.

New SQL (sales rollup, refund/cancel transitions, review insert + CHECK, rating average, review-aware receipts) was verified against a live Postgres + PostGIS instance; that test caught and fixed a Date-binding issue in the sales date filter (bind ISO strings, cast to `timestamptz` in SQL).

## Phase 5 begins — PWA + load/perf suite (t55 / t56)

Phase 5 is post-MVP hardening. First two tasks:

- **t55 — PWA + install.** A web manifest (`app/manifest.ts` → `/manifest.webmanifest`, standalone display, `start_url: /map`, Sundae-Modernism theme colours) and brand icon set (192/512 + maskable + apple-touch + favicon, generated on-palette). The existing **single** service worker (`public/sw.js`) — previously push-only — now also runs the **offline shell**: precaches an `/offline` fallback page and core assets, serves navigations network-first with a cached/offline fallback, cache-first for hashed `/_next/static`, and stale-while-revalidate for other same-origin GETs, while never touching cross-origin (map tiles, Ably) or `/api/*`. The SW is registered on app load (`components/pwa/ServiceWorkerRegister.tsx`, production-only) so offline + install work without push opt-in; `PushOptIn` reuses the same registration. An `InstallPrompt` captures `beforeinstallprompt` for an unobtrusive “Add to home screen” banner. Both are mounted app-wide in `providers.tsx`.

- **t56 — performance + load testing.** A **standalone** [k6](https://k6.io) suite in a top-level `load/` directory that sits **outside the npm workspaces**, so it never enters the app's `typecheck`/`lint`/`build` and never deploys. It’s the first of the project’s separated test harnesses — things meant to run _later_ in the pipeline live here, not in the app. Scenarios: `smoke` (public reachability), `demand-pins` (the customer write path — `POST /api/requests` → `GET /api/vans` under concurrency), `vendor-demand` (the SSR demand-read/clustering path), and `realtime-token` (the Ably token connection-storm hotspot). All config is env-driven (`TARGET_URL`, `CUSTOMER_COOKIE`/`VENDOR_COOKIE`, ramp + VU overrides); thresholds make k6 exit non-zero on breach for CI gating. A separate `.github/workflows/load-test.yml` (manual `workflow_dispatch` + nightly schedule, never blocking PRs) installs k6 and runs against a deployed target. See `load/README.md`.

Remaining Phase 5: t50 (smart-route optimiser), t51 (predictive demand), t52 (shift planning), t53 (vendor analytics), t54 (gamified shift goals), t57 (observability + alerts), t58 (beta → GA launch).

## Public marketing front-end — landing, login, pricing, sign-up

Implements the Stitch designs for the public-facing pages (these are front-end work, not numbered t-tasks):

- **`/` landing** — rebuilt as a marketing home with shared `MarketingNav` + `MarketingFooter`, a hero, a `#features` section, the two role CTAs, and a `#contact` section (so the nav's Home/Features/Contact links all resolve).
- **`/login`** — the split-layout sign-in from the mockup (brand hero panel + “Welcome back” form). Wired to the project's **real** Auth.js providers — Google OAuth, passwordless email magic link, and dev-login. There's no password provider yet, so the form is passwordless rather than shipping a dead password field.
- **`/pricing`** — the three-tier pricing page (Sno-Cone £0 / Classic Scoop £29 / Sprinkle Elite £99), “no hidden toppings” section, and an FAQ accordion. Tier copy + figures live in `apps/web/lib/pricing.ts` as a single swap point that drives the page (and any future Stripe products).
- **`/signup`** — the multi-step “Who are you?” wizard (Role → Details → Done) with the melting-scoop stepper. The details step is a front-end prototype (no credentials/registration backend yet); the success step enters the app via dev-login as the chosen role in dev, or points at `/login` in production.

All four reuse the existing Sundae Modernism Tailwind tokens and UI kit (no Material Symbols / CDN Tailwind from the raw exports). Verified: typecheck, lint, and a font-stubbed build all clean (`/pricing` prerenders static; `/login` and `/signup` are dynamic).

## Claude Code prompts (testing + audit)

`prompts/claude-code/` holds ready-to-paste **Claude Code** prompts for running
testing and a full health check from inside the repo. They follow the
separated-test rule (suites live outside the workspaces, like `load/`): `01`
Vitest unit tests, `02` DB/API integration tests against live PostGIS, `03`
Playwright E2E of the critical flows, and `04` a **full-flow audit** that sweeps
the whole app for anything broken/inconsistent and writes `AUDIT.md`. Each prompt
reads `prompts/claude-code/CONTEXT.md` first (shared stack/verification/PostGIS
primer) so a fresh session stays consistent. See `prompts/claude-code/README.md`.
