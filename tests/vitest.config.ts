import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Resolve a path relative to this config file (the tests/ dir). */
const fromHere = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  test: {
    environment: 'node',
    include: ['unit/**/*.test.ts'],
  },
  resolve: {
    // Let tests reach the workspace packages and the web app without being a
    // workspace member themselves. Tests import the leanest source module they
    // need (via relative paths) to stay pure; these aliases resolve the bare
    // `@scooproute/*` / `@web/*` specifiers for any future cross-imports.
    alias: {
      '@scooproute/db': fromHere('../packages/db/src/index.ts'),
      '@scooproute/realtime': fromHere('../packages/realtime/src/index.ts'),
      '@web': fromHere('../apps/web'),
    },
  },
});
