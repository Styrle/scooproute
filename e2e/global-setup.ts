import { applySchema, closeDb, seedBase } from './helpers/db';

/** Build the schema and seed the dev users/vendor once before the suite. */
export default async function globalSetup(): Promise<void> {
  try {
    await applySchema();
    await seedBase();
  } finally {
    await closeDb();
  }
}
