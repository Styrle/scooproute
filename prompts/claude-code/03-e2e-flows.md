# Prompt 03 — End-to-end flow tests (Playwright)

> Paste everything below into Claude Code, run from the repo root.

---

You are adding **end-to-end tests** for ScoopRoute's critical flows. First read
`prompts/claude-code/CONTEXT.md` (the "critical end-to-end flow" section) and the
relevant pages/components before writing anything.

## Goal

A **Playwright** suite in a top-level `e2e/` directory **outside the workspaces**
(its own `package.json` + `playwright.config.ts`, like `load/`), driving a locally
running dev server. Auth uses the **dev-login** provider so no third-party keys
are needed; third-party features (Stripe/Ably/push) are exercised via their
dev/no-op paths.

## Setup

1. `e2e/package.json` with `@playwright/test`; scripts `"test": "playwright test"`,
   `"test:ui": "playwright test --ui"`.
2. `playwright.config.ts`: `webServer` boots `npm run dev` (root) on a fixed port,
   `baseURL` set, `reuseExistingServer` locally. Run the app with no third-party
   keys so wrappers no-op; provide `AUTH_SECRET` and a working
   `DATABASE_URL` (a seeded local Postgres+PostGIS — reuse Prompt 02's setup).
3. Add a sign-in helper that uses the dev-login forms on `/login`
   (`As customer` / `As vendor`).

## Flows to cover

1. **Marketing/public:** `/` loads; nav links (Home/Features/Pricing/Contact)
   resolve and anchors scroll; `/pricing` shows the three tiers (£0/£29/£99) and
   the FAQ accordion opens/closes; every internal link returns 200 (no dead hrefs).
2. **Sign-up wizard (`/signup`):** Role → Details → Done; "Create account" is
   disabled until the form is valid; in dev the success CTA enters the app.
3. **Customer happy path:** dev-login as customer → `/map` renders → drop a
   request (the Request-a-Scoop flow) → it appears in History.
4. **Vendor happy path:** dev-login as vendor → dashboard tiles render → go
   online → demand zone detail → accept route → mark stop complete.
5. **Transaction loop:** with a matched request, the customer `PayPrompt`
   appears; use the **dev simulate-payment** path → order shows paid → after the
   vendor completes the stop → fulfilled → the customer can **Rate** it →
   reputation updates on the vendor profile. Vendor **refund** of a paid order
   moves it to refunded and drops it from takings.
6. **PWA:** `/manifest.webmanifest` is served and valid; the `/offline` route
   renders; icons referenced by the manifest return 200.

Prefer resilient selectors (roles, labels, text) over brittle CSS. Keep tests
independent and idempotent (truncate/seed between specs as needed).

## Done criteria

- `cd e2e && npm install && npx playwright install --with-deps && npm test` passes.
- Root `npm run typecheck`/`npm run lint` unaffected (`e2e/` is not a workspace).
- Summarise which flows pass, any flakiness, and any genuinely broken behaviour
  found (file it clearly — don't paper over it).
