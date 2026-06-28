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
 */
const connectionString = process.env.DATABASE_URL;

const queryClient = connectionString
  ? postgres(connectionString, { max: 10 })
  : postgres({ max: 10, host: 'localhost' });

export const db = drizzle(queryClient, { schema });
export type DB = typeof db;

export function assertDbEnv(): void {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required (Neon Postgres connection string).');
  }
}
