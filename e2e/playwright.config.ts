import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT || 3100);
const BASE_URL = `http://127.0.0.1:${PORT}`;

// Reuse Prompt 02's local Postgres+PostGIS. No third-party keys are set, so the
// Stripe / Ably / push / redis wrappers all run their dev/no-op paths.
const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://scoop:scoop@localhost:5432/scooproute';
const AUTH_SECRET = process.env.AUTH_SECRET || 'e2e-placeholder-secret-not-for-production';

export default defineConfig({
  testDir: './tests',
  globalSetup: './global-setup.ts',
  // One shared DB + shared dev-login users → run serially to avoid cross-test races.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  // Generous: the Next dev server compiles routes on first hit.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    navigationTimeout: 60_000,
    actionTimeout: 15_000,
    // Deny geolocation so the customer map takes its no-fix path deterministically.
    permissions: [],
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev -w web -- -p ' + PORT,
    cwd: '..',
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      DATABASE_URL,
      AUTH_SECRET,
      // Ensure no stray keys flip a wrapper into "configured" mode.
      STRIPE_SECRET_KEY: '',
      ABLY_API_KEY: '',
    },
  },
});
