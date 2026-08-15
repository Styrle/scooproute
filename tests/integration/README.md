# ScoopRoute integration tests (DB + API against live PostGIS)

These exercise the data layer (`packages/db/src/queries/*`) and the order-lifecycle
API route handlers against a **real Postgres + PostGIS**, committed as a
repeatable Vitest suite. Like `tests/` (unit) and `load/` (k6), this lives
**outside the npm workspaces**, so it never enters the app's
`typecheck`/`lint`/`build` or deploys.

## 1. Provision Postgres + PostGIS

Any Postgres 14+ with the PostGIS extension works. The suite expects:

```
DATABASE_URL=postgresql://scoop:scoop@localhost:5432/scooproute
```

### Docker (used to verify this suite)

```bash
docker run -d --name scooproute-test-pg \
  -e POSTGRES_USER=scoop -e POSTGRES_PASSWORD=scoop -e POSTGRES_DB=scooproute \
  -p 5432:5432 postgis/postgis:16-3.4

# PostGIS is preinstalled in that image, but enabling it is idempotent:
docker exec scooproute-test-pg psql -U scoop -d scooproute -c "CREATE EXTENSION IF NOT EXISTS postgis;"
```

### A local cluster (e.g. Debian/Ubuntu)

```bash
sudo apt-get install postgresql postgresql-16-postgis-3   # match your PG major
sudo -u postgres psql -c "CREATE USER scoop PASSWORD 'scoop';"
sudo -u postgres psql -c "CREATE DATABASE scooproute OWNER scoop;"
sudo -u postgres psql -d scooproute -c "CREATE EXTENSION IF NOT EXISTS postgis;"
# If the cluster is stopped: pg_ctlcluster 16 main start
```

## 2. Run

From this `tests/` directory:

```bash
npm install          # once (shared with the unit suite)
npm run test:integration
```

That single command:

1. **globalSetup** ([globalSetup.ts](globalSetup.ts)) applies [schema.sql](schema.sql),
   which drops and rebuilds the minimal tables the queries touch.
2. **setup** ([setup.ts](setup.ts)) `TRUNCATE … RESTART IDENTITY CASCADE`s every
   table before each test for isolation.
3. Runs the suites serially (one shared DB) and exits non-zero on any failure.

Point it at a different database by exporting `DATABASE_URL` before running.

`npm test` still runs only the **unit** suite ([../vitest.config.ts](../vitest.config.ts));
the integration suite is opt-in via its own config
([../vitest.integration.config.ts](../vitest.integration.config.ts)).

## Design notes / PostGIS gotchas honoured

- **Unquoted geography.** [schema.sql](schema.sql) uses `geography(Point,4326)`
  (not the quoted form from migration `0000`, which fails in vanilla psql).
- **Never read a raw geography via Drizzle relational/`returning()`.** Seeding and
  assertions go through a raw `postgres.js` client ([helpers.ts](helpers.ts));
  geography is written with `ST_SetSRID(ST_MakePoint(...),4326)::geography` and the
  queries-under-test read it back via `ST_AsGeoJSON`/`ST_X`/`ST_Y`. Seeded vendor
  profiles keep `location` NULL so `getVendorContextByEmail`'s relational read of
  `vendor_profiles` is safe locally.
- **Dates bound as ISO strings cast to `::timestamptz`** in the seed helpers, the
  same fix the production sales date filter uses.
- The env-gated wrappers (Stripe / Ably / push) have no keys in the test env, so
  routes exercise the unconfigured/dev path without reaching the network.

## Coverage

| File | What it covers |
| --- | --- |
| `orders.test.ts` | pricing from in-stock menu average, create → pay → fulfil, one-order-per-request idempotency, pay-by-session + fulfil idempotency, customer-scoped reads |
| `cancel-refund.test.ts` | `cancelPendingOrderForCustomer` (pending-only, scoped); transactional `cancelRequestForCustomer` (request→cancelled, vendor cleared, pending order voided; refuses fulfilled/expired); `markOrderRefunded` (paid→refunded only, idempotent, vendor-scoped) |
| `reviews.test.ts` | `createReview` (fulfilled + owned only, duplicate no-op, guard); the DB rating `CHECK`; `getVendorRatingSummary` averaging + null/0 |
| `sales.test.ts` | takings count paid+fulfilled, refunds listed-but-excluded, `from`/`to` bounds, flavour rollup |
| `demand.test.ts` | `ST_SnapToGrid` clustering at 0.002°, `min=2` threshold, exclusion of expired/cancelled/fulfilled/matched; `getVendorAveragePriceCents` |
| `receipts.test.ts` | `reviewable`/`rating` via the reviews LEFT JOIN; customer scoping (list + by-session) |
| `api-guards.test.ts` | review / refund / cancel route handlers with a mocked `auth()` — 401/403/404/409/422 and the happy path |
