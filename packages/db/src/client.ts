import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * One pooled client per server instance. Use Neon's *pooled* connection string.
 *
 * The connection is created lazily by postgres.js (no socket until the first
 * query), and we avoid throwing on a missing URL at import time so that builds
 * which merely import the db (e.g. via the Auth.js adapter) don't fail when
 * DATABASE_URL isn't set. Validate the env explicitly with `assertDbEnv()`
 * in scripts/entrypoints that actually need a connection.
 *
 * Reading env at module scope is safe on Cloudflare Workers: the adapter
 * imports the Next server bundle from inside the fetch handler, after it has
 * copied the Worker's vars and secrets into `process.env`.
 */
const connectionString = process.env.DATABASE_URL;

/**
 * Tuned for serverless rather than a long-lived Node process. Workers run many
 * short-lived isolates, so each one keeps a small pool; `prepare: false` is
 * required because Neon's pooled endpoint is PgBouncer in transaction mode,
 * which can't hold named prepared statements across a pooled connection.
 */
const clientOptions = {
  max: 5,
  idle_timeout: 20,
  connect_timeout: 10,
  prepare: false,
} as const;

const queryClient = connectionString
  ? postgres(connectionString, clientOptions)
  : postgres({ ...clientOptions, host: 'localhost' });

export const db = drizzle(queryClient, { schema });
export type DB = typeof db;

export function assertDbEnv(): void {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required (Neon Postgres connection string).');
  }
}
