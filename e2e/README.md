# ScoopRoute end-to-end tests (Playwright)

Drives the critical flows against a locally running dev server. Auth uses the
**dev-login** provider (no third-party keys), and Stripe/Ably/push run their
dev/no-op paths. Like `load/`, `tests/`, and `tests/integration/`, this lives
**outside the npm workspaces**, so it never enters the app's
`typecheck`/`lint`/`build` or deploys.

## Prerequisites

- A local **Postgres + PostGIS** (reuse Prompt 02's setup). The suite defaults to
  `postgresql://scoop:scoop@localhost:5432/scooproute`; override with `DATABASE_URL`.
  ```bash
  docker run -d --name scooproute-test-pg \
    -e POSTGRES_USER=scoop -e POSTGRES_PASSWORD=scoop -e POSTGRES_DB=scooproute \
    -p 5432:5432 postgis/postgis:16-3.4
  ```
- Node + the repo's root `npm install` already run (the dev server uses the
  workspaces).

## Run

```bash
cd e2e
npm install
npx playwright install --with-deps   # or: npx playwright install chromium
npm test                             # headless; npm run test:ui for the UI mode
```

`global-setup.ts` rebuilds the schema ([schema.sql](schema.sql), hand-built for
vanilla PostGIS with the **unquoted** `geography(Point,4326)` type) and seeds the
two dev-login users + a priced vendor. `playwright.config.ts`'s `webServer` boots
`npm run dev -w web` on **port 3100** with a clean env (`DATABASE_URL`,
`AUTH_SECRET`, and blanked `STRIPE_SECRET_KEY`/`ABLY_API_KEY` so the wrappers
no-op). Tests run **serially** (`workers: 1`) against the one shared DB, and
`clearTransactions()` wipes per-test state.

## Flows covered

| Spec | Flow |
| --- | --- |
| `marketing.spec.ts` | `/` hero + CTAs; nav links resolve; `#features`/`#contact` anchors; no dead internal links on `/` or `/pricing` |
| `pricing.spec.ts` | the three tiers (£0/£29/£99) + featured badge; FAQ accordion opens/closes |
| `signup.spec.ts` | Role → Details → Done; "Create account" gated until the form is valid; dev success CTA enters the app |
| `customer.spec.ts` | dev-login → `/map` renders → Request-a-Scoop sheet → place a request → it appears in History |
| `vendor.spec.ts` | dev-login → dashboard demand tiles; seeded demand reflected; accept → complete a zone |
| `transaction.spec.ts` | matched request → PayPrompt → **dev simulate-payment** → paid → vendor completes → fulfilled → customer rates → vendor reputation updates; **refund** of a paid order → refunded + dropped from takings |
| `pwa.spec.ts` | `/manifest.webmanifest` valid + icons 200; `/offline` renders |

## Notes, deliberate choices & a real issue found

- **Vendor `location` is seeded NULL.** `getVendorContextByEmail` does a Drizzle
  *relational* read of `vendor_profiles`, which selects the `location` geography
  column. On vanilla local PostGIS that column reads back as **WKB hex**, and the
  custom `geographyPoint.fromDriver` only accepts GeoJSON — so it **throws**, and
  any page/route using that helper (vendor profile, sales, zone accept/complete)
  fails closed locally whenever the vendor has a location set. On Neon it reads
  back as GeoJSON, so production is unaffected. This is the same latent issue
  flagged in the integration suite; with a NULL location the read is skipped and
  the flows work. **Worth fixing** by selecting `location` via `ST_AsGeoJSON` in
  `getVendorContextByEmail` (or omitting the column) so the data layer is portable
  off Neon.
- **Bottom map overlays are clicked via `dispatchEvent('click')`.** The
  Request-a-Scoop / Pay controls are absolutely positioned at the bottom of the
  map; in a headless viewport they fall just below the fold and can't be scrolled
  into view, so a normal click fails its actionability check. Dispatching the
  click fires the real React handler. Not a product bug — `dvh` sizing shows them
  on a real device.
- **The PayPrompt button relabels to "Starting…" mid-payment**, so the suite waits
  on the **server state** (polling the order to `paid`) rather than the button
  text after clicking pay.
- **The map-driven accept/complete loop is exercised via the real authenticated
  routes** (`/api/vendor/zones/{accept,complete}`) rather than dragging the
  maplibre canvas, which is too brittle for E2E. The endpoints are the same ones
  the in-map buttons call. Pay, rate, and refund all go through the actual UI.

## Flakiness

None observed across full runs (15/15 green). First run is slower while the Next
dev server compiles each route on first hit — timeouts are set generously
(90s/test, 60s navigation) to absorb that.
