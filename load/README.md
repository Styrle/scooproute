# ScoopRoute load & performance suite (t56)

A **standalone** [k6](https://k6.io) load suite that stresses the realtime + demand
pipeline. It deliberately lives **outside** the npm workspaces (`apps/*`,
`packages/*`), so it never enters the app's `typecheck` / `lint` / `build` and
never ships to Vercel. Run it on demand, or wire it into a pipeline stage that
runs against a deployed target (see `.github/workflows/load-test.yml`).

This is the first of the project's **separated test harnesses**: things meant to
run *later* in the pipeline (load, soak, performance budgets, and eventually
integration tests) live here rather than inside the app, so the build stays lean
and these can be gated independently.

## Why k6

Scriptable in plain JS, purpose-built for load/perf, first-class thresholds that
exit non-zero on breach (so CI can gate on them), and no coupling to the Next
build. The scripts run in k6's own runtime, not Node — that's why they're plain
`.js` with `k6/*` imports and aren't linted by the app config.

## Install k6

```
# macOS
brew install k6
# Debian/Ubuntu
sudo gpg -k && \
  sudo apt-get install -y k6   # or follow https://grafana.com/docs/k6/latest/set-up/install-k6/
```

## Configure

All config is via env vars (no secrets in the repo):

| Var | Default | Purpose |
| --- | --- | --- |
| `TARGET_URL` | `http://localhost:3000` | Base URL of the target deployment |
| `CUSTOMER_COOKIE` | – | Session cookie for a logged-in **customer** |
| `VENDOR_COOKIE` | – | Session cookie for a logged-in **vendor** |
| `PEAK_VUS` | per-scenario | Override peak virtual users |
| `RAMP_UP` / `HOLD` / `RAMP_DOWN` | `30s` / `1m` / `20s` | Ramp profile |
| `CENTRE_LNG` / `CENTRE_LAT` / `SPREAD_DEG` | Manchester / `0.03` | Where demand pins scatter |

Auth.js protects most endpoints. For authenticated scenarios, copy a session
cookie from a logged-in browser (DevTools → Application → Cookies →
`__Secure-authjs.session-token` or `authjs.session-token`) into `CUSTOMER_COOKIE`
/ `VENDOR_COOKIE`, or seed a long-lived test session. The smoke test needs no
cookie.

## Run

```
cd load
npm run smoke                              # reachability, no auth
TARGET_URL=https://staging.example \
  CUSTOMER_COOKIE='authjs.session-token=…' npm run load:demand
VENDOR_COOKIE='authjs.session-token=…'   npm run load:vendor
CUSTOMER_COOKIE='…'                       npm run load:realtime
PEAK_VUS=200 HOLD=3m npm run load:demand  # bigger run
```

## Scenarios

| Script | Path exercised | What it proves |
| --- | --- | --- |
| `scenarios/smoke.js` | `/login`, `/manifest.webmanifest`, `/api/push/config` | Target is up before a real run |
| `scenarios/demand-pins.js` | `POST /api/requests` → `GET /api/vans` | Demand **write** path + PostGIS inserts under concurrency |
| `scenarios/vendor-demand.js` | `GET /vendor/dashboard`, `/vendor/demand` | Demand **read** path — snap-to-grid clustering on every render |
| `scenarios/realtime-token.js` | `GET /api/realtime/token` | Connection-storm hotspot (every client fetches a token) |

Each script sets `thresholds`; a breach makes k6 exit non-zero, which is what the
CI job gates on. Tune the limits in `lib/common.js` and per-scenario `options`.

## Frontend performance

For Lighthouse/PWA budgets (install-ability, TTI, bundle weight on the customer
map), run Lighthouse CI against the same `TARGET_URL` as a separate pipeline
step — it complements k6's backend load numbers. Not included here to keep the
suite dependency-light; add `@lhci/cli` with a budget when you want it gated.
