import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const fromHere = (p: string) => fileURLToPath(new URL(p, import.meta.url));

const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://scoop:scoop@localhost:5432/scooproute';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['integration/**/*.test.ts'],
    globalSetup: ['./integration/globalSetup.ts'],
    setupFiles: ['./integration/setup.ts'],
    // Hit one shared database — run files serially so per-test TRUNCATEs from
    // different files never race each other.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
    env: {
      DATABASE_URL,
      // Keep the env-gated wrappers (Stripe / Ably / push / redis) as no-ops so
      // routes exercise the unconfigured path without reaching the network.
      NODE_ENV: 'test',
    },
  },
  resolve: {
    alias: {
      '@scooproute/db': fromHere('../packages/db/src/index.ts'),
      '@scooproute/realtime': fromHere('../packages/realtime/src/index.ts'),
      '@scooproute/payments': fromHere('../packages/payments/src/index.ts'),
      '@scooproute/push': fromHere('../packages/push/src/index.ts'),
      '@scooproute/logger': fromHere('../packages/logger/src/index.ts'),
      // The web app's "@/..." path alias and a convenience "@web/...".
      '@/': `${fromHere('../apps/web')}/`,
      '@web': fromHere('../apps/web'),
    },
  },
});
