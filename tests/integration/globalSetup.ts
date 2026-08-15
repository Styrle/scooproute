import { applySchema, closeDb } from './helpers';

/**
 * Runs once before the integration suite: (re)builds the hand-built schema on
 * the target database. Per-test isolation is handled by TRUNCATE in setup.ts.
 */
export async function setup(): Promise<void> {
  try {
    await applySchema();
  } finally {
    // This is a distinct client instance from the test workers'; close it so we
    // don't leak the connection used purely for DDL.
    await closeDb();
  }
}
