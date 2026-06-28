# ScoopRoute — Claude Code prompts

Ready-to-paste prompts for running testing and a full health check on ScoopRoute
**from inside Claude Code**, in the repo. They follow the project's
**separated-test** rule: anything that runs later in a pipeline (load, E2E, heavier
test setup) lives outside the npm workspaces so it never bloats the app build.
The `load/` k6 suite is the existing precedent; these prompts create siblings
(`tests/`, `e2e/`).

## How to use

1. Open Claude Code in the repo root.
2. Open the prompt file you want, copy its body (everything below the `---`),
   and paste it as your message.
3. Each prompt is self-contained and tells Claude Code to read
   [`CONTEXT.md`](./CONTEXT.md) first — the shared primer with the stack, the
   verification routine, and the local PostGIS gotchas, so a fresh session does
   the right thing and doesn't re-litigate settled decisions.

## The prompts

| File | What it does | Creates |
| --- | --- | --- |
| [`CONTEXT.md`](./CONTEXT.md) | Shared project primer (read first) | — |
| [`01-unit-tests.md`](./01-unit-tests.md) | Vitest unit tests for pure logic (pricing, order math, CSV, review bounds, roles, channels) | `tests/` |
| [`02-integration-tests.md`](./02-integration-tests.md) | DB + API integration tests against live PostGIS (order lifecycle, cancel/refund, reviews, sales, clustering, auth guards) | `tests/integration/` |
| [`03-e2e-flows.md`](./03-e2e-flows.md) | Playwright E2E for the critical customer/vendor/marketing flows via dev-login | `e2e/` |
| [`04-full-flow-audit.md`](./04-full-flow-audit.md) | **The big sweep** — health-checks the whole app end to end for anything broken, inconsistent, or half-wired, and writes `AUDIT.md` | `AUDIT.md` |

## Suggested order

Run **04 (audit)** first for a fast read on the app's overall health and a
findings list, then **01 → 02 → 03** to build durable test coverage. 04 can be
re-run any time as a pre-launch gate.

## Notes

- These prompts don't add anything to the app build or to Vercel — the suites
  they create are standalone and run as their own steps (wire them into CI
  alongside the existing `.github/workflows/load-test.yml` if you want them
  gated).
- The audit prompt fixes only trivial, safe issues and hands back anything
  behavioural — so it's safe to run without it making surprising changes.
