# Prompt 01 — Unit tests (Vitest)

> Paste everything below into Claude Code, run from the repo root.

---

You are setting up **unit tests** for ScoopRoute. First read
`prompts/claude-code/CONTEXT.md` and the root `README.md`, then unzip nothing —
work against the live repo.

## Goal

Stand up a **Vitest** suite in a top-level `tests/` directory that is **outside
the npm workspaces** (follow the `load/` precedent — its own `package.json`, not
added to `apps/*`/`packages/*`), so it never enters the app build and runs as its
own pipeline step. It should import pure logic from the workspace packages and
the web app via relative paths / TS path aliases.

## Setup

1. Create `tests/` with its own `package.json` (`"name": "scooproute-tests"`,
   private), `vitest.config.ts`, and `tsconfig.json` that can resolve
   `@scooproute/*` packages and `apps/web` modules. Add devDeps `vitest` and any
   needed types **inside `tests/`**, not the root.
2. Add scripts: `"test": "vitest run"`, `"test:watch": "vitest"`.
3. Do **not** touch the root `package.json` workspaces array.

## What to test (pure logic only — no DB, no network)

Target functions that are deterministic and side-effect-free. Read each source
file first, then write focused tests:

- **Pricing** (`apps/web/lib/pricing.ts`): every tier has the agreed figure
  (£0 / £29 / £99), unique ids, non-empty feature lists, and valid CTA hrefs.
- **Order pricing math** (`packages/db/src/queries/orders.ts`): the per-order
  amount = quantity × in-stock menu average; the sales rollup excludes
  `refunded` from takings but includes it in rows; null flavours group as
  "Unspecified". (Extract/seed the pure parts; if a function needs the DB, defer
  it to the integration prompt instead.)
- **CSV escaping** (`apps/web/app/api/vendor/sales/export/route.ts`): factor the
  `csvCell` quoting into a tiny exported helper if it isn't already, then test
  quotes/commas/newlines are escaped per RFC 4180.
- **Review validation** (`packages/db/src/queries/reviews.ts`): rating bounds
  (reject < 1, > 5, non-integers) — test the guard, not the insert.
- **Roles** (`apps/web/lib/roles.ts`): `homeForRole` maps vendor → `/vendor/dashboard`, else `/map`.
- **Realtime channel names** (`packages/realtime/src/channels.ts`): stable,
  collision-free channel strings for the same inputs.

If a unit needs refactoring to be testable (e.g. inline logic in a route), make
the **smallest** extraction into a pure exported helper and update the caller —
don't change behaviour.

## Done criteria

- `cd tests && npm install && npm test` passes.
- Root `npm run typecheck` and `npm run lint` still clean (your extractions must
  not break the app).
- Print a one-paragraph summary of what's covered and any logic you had to
  extract to make it testable. Do **not** add Vitest to the root build.
