# Prompt 04 — Full-flow audit & health check

> Paste everything below into Claude Code, run from the repo root. This is the
> "go through everything and find anything broken" sweep.

---

You are doing a **comprehensive health check** of the entire ScoopRoute app —
end to end, across both surfaces — to surface anything broken, inconsistent, or
half-wired **before launch**. First read `prompts/claude-code/CONTEXT.md`, the
root `README.md`, and `scooproute-CONTINUATION-PROMPT.md` if present.

Work methodically through every section below. Produce a single report at
`AUDIT.md` as you go. **Fix only trivial, clearly-safe issues** (dead link, wrong
import path, missing precache entry, stale "ScoopSwift" copy from the mockups);
for anything behavioural or risky, **document it — don't guess a fix**. Never
re-litigate locked decisions (in-app Stripe, Checkout hosted redirect,
ST_SnapToGrid clustering, prices in pence, Auth.js-by-email, env-gated wrappers).

## 0. Baseline build health

- `npm run typecheck`, `npm run lint`, and the **font-stubbed** `next build`
  (stub `next/font/google` in `apps/web/app/layout.tsx`, build, then restore so
  `grep -c next/font/google` is `1`). Record results. The build warnings listed
  in CONTEXT.md are benign — don't chase them.

## 1. Static integrity sweep

- **Broken/circular imports & path aliases:** every `@/…` and `@scooproute/…`
  import resolves; no import of a deleted/renamed file.
- **Dead internal links:** grep every `href="/…"` and `<Link href>` to an
  internal route; confirm a matching route segment exists under
  `apps/web/app/**`. Flag any that 404 (e.g. nav items pointing at pages that
  don't exist).
- **Referenced-but-missing assets:** every file named in the web manifest
  (`app/manifest.ts`) and the service-worker precache list (`public/sw.js`)
  exists in `public/`. Every icon path in `layout.tsx` metadata exists.
- **Env vars:** cross-check every `process.env.X` against `.env.example`; flag
  any referenced var that isn't documented, and any documented var that's unused.
- **Stale mockup copy:** no "ScoopSwift" or other placeholder brand left over
  from the Stitch exports.

## 2. Route inventory & render check

- Enumerate all routes (pages + route handlers) under `apps/web/app`.
- Boot the dev server against a seeded local Postgres+PostGIS (see CONTEXT.md
  gotchas) with **no third-party keys** so wrappers no-op. Hit every page route;
  confirm none 500s. Note which require auth and redirect correctly.
- For each **API route**, confirm: method(s) handled; an auth guard appropriate
  to its surface (customer vs vendor vs public); sane status codes on the
  unauthorised / not-found / wrong-state paths. Flag any handler missing a guard
  or leaking another user's data (every customer/vendor read must be scoped).

## 3. Database & migrations

- On a fresh PostGIS DB, attempt the migrations in order from
  `packages/db/drizzle`. The quoted `"geography(Point, 4326)"` in `0000` fails in
  vanilla psql (works on Neon) — note whether the standard migrate path works on
  the target and document the workaround if not.
- Confirm every column/table/enum referenced in `packages/db/src/queries/*.ts`
  exists in the schema, and that `order_status` / `request_status` enums cover
  every status value written anywhere in the code.
- Spot-check the date-binding and geography-read gotchas (CONTEXT.md) aren't
  reintroduced in any query.

## 4. Env-gated wrapper integrity

For `payments`, `realtime`, `push`, `redis`: confirm that with the key **absent**,
`isXConfigured()` is false and every public function no-ops (returns, doesn't
throw); and that callers handle the no-op path (e.g. `PayPrompt`, accept-route
notifications, demand feed publish). The whole app must run with an empty `.env`
beyond `AUTH_SECRET`/`DATABASE_URL`.

## 5. End-to-end flow trace (the important one)

Trace the critical flow at the code level and confirm each handoff's **contract
matches between caller and callee**:

1. `POST /api/requests` writes a `geography` pin → 2. clustering reads it
   (`ST_SnapToGrid`) → 3. vendor accept-route reserves the zone's open requests →
   4. `PayPrompt` appears (`/api/orders/payable`) → 5. Stripe Checkout **or** the
   dev simulate-payment path marks the order `paid` (idempotent on the webhook) →
   6. live location broadcast + ETA banner over the customer's Ably channel →
   7. mark-stop-complete flips order `paid → fulfilled` and fans out `arrived` →
   8. customer **rate** (fulfilled only) and vendor **refund** (paid only).

Verify: order status transitions are gated (no illegal jumps); realtime channel
names match between publisher and subscriber (`packages/realtime/src/channels.ts`);
every `notifyUsers`/push call targets the right recipients; receipts and earnings
read the same `orders` rows the lifecycle writes. Flag any place a step's output
doesn't match the next step's expected input.

## 6. PWA & front-end consistency

- `manifest.webmanifest` is valid (icons, `start_url`, display); the SW precache
  list matches real files; SW is registered on load and push opt-in reuses it.
- Design tokens: no use of a non-existent `amber` token (warm states use
  `tertiary-container` / `on-tertiary-container`); pricing figures come only from
  `apps/web/lib/pricing.ts`.
- Basic a11y on the public pages: each page has one `<h1>`, inputs have labels,
  interactive controls are buttons/links (not divs), images/icons have alt/aria.

## Output

Write `AUDIT.md` with a top summary table (area → ✅ / ⚠️ / ❌) and, under each
area, every finding as: **severity** (blocker / should-fix / nit), **file:line**,
what's wrong, and the suggested fix. List separately the trivial fixes you made
vs. the issues you're handing back. End with a short "is the flow sound?"
verdict. Keep `npm run typecheck`/`lint` clean after any fixes you apply.
