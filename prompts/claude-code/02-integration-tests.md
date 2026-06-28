# Prompt 02 — Integration tests (DB + API against live PostGIS)

> Paste everything below into Claude Code, run from the repo root.

---

You are writing **integration tests** for ScoopRoute against a real
Postgres + PostGIS. First read `prompts/claude-code/CONTEXT.md` (especially the
**Local PostGIS gotchas**) and `packages/db/src/queries/*.ts`.

## Goal

Exercise the data layer and the order lifecycle end-to-end against a live DB —
the same approach the project already uses for ad-hoc verification, but committed
as a repeatable suite under top-level `tests/integration/` (outside the
workspaces, its own Vitest project or a tagged subset of Prompt 01's `tests/`).

## DB setup

1. Provision local Postgres + PostGIS (document the commands in
   `tests/integration/README.md`). Enable `CREATE EXTENSION postgis`.
2. **Hand-build the minimal tables** the queries touch, using the **unquoted**
   `geography(Point,4326)` type (the quoted form in migration `0000` fails in
   vanilla psql). Mirror the real columns from `packages/db/src/schema/*.ts`
   (incl. `created_at`/`updated_at` defaults) so Drizzle inserts succeed.
3. Use `DATABASE_URL=postgresql://scoop:scoop@localhost:5432/scooproute`.
4. `TRUNCATE … RESTART IDENTITY CASCADE` between tests for isolation.

## Watch-outs (these have bitten before)

- Never `SELECT` the raw `location` geography via Drizzle relational/`returning()`
  — select only needed columns or `ST_AsGeoJSON`.
- Bind dates as `date.toISOString()` and cast `::timestamptz` in SQL.

## What to cover

- **Order lifecycle** (`queries/orders.ts`): create (priced from in-stock menu
  average) → pay → fulfil; the unique `request_id` (one order per request);
  idempotent paid/fulfilled transitions.
- **Cancel/refund (t48):** `cancelPendingOrderForCustomer` only voids `pending`;
  `cancelRequestForCustomer` is transactional (request → `cancelled`, matched
  vendor cleared, pending order voided) and refuses fulfilled/expired;
  `markOrderRefunded` only flips `paid` → `refunded`, is idempotent, and won't
  touch a fulfilled order.
- **Reviews (t49):** `createReview` only on a fulfilled, customer-owned order;
  duplicate submit is a no-op; the DB `CHECK` rejects rating outside 1–5;
  `getVendorRatingSummary` averages correctly and returns null/0 for none.
- **Sales report (t46):** takings count only paid+fulfilled; refunds listed but
  excluded; `from`/`to` bounds work; flavour rollup correct.
- **Demand clustering** (`queries/demand.ts`): `ST_SnapToGrid` at 0.002° groups
  nearby pins, honours the `min = 2` threshold, and excludes
  expired/cancelled/fulfilled requests.
- **Receipts:** carry `reviewable`/`rating` (LEFT JOIN reviews); customer-scoped.

For **API routes**, test the auth guards and status codes by importing the route
handlers and invoking them with crafted `Request`s + a mocked `auth()` session
(customer/vendor/unauthenticated) — assert 401/403/404/409/422 paths, not just
happy paths.

## Done criteria

- The suite spins up, seeds, runs, and passes locally; document the one-command
  run in `tests/integration/README.md`.
- Root `npm run typecheck`/`npm run lint` stay clean.
- Summarise coverage and any real bugs found (fix small ones; flag larger ones).
