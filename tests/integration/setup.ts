import { afterAll, beforeEach } from 'vitest';
import { closeDb, resetDb } from './helpers';

// Fresh tables before every test for isolation.
beforeEach(async () => {
  await resetDb();
});

// Close the worker's seeding client once the file's tests are done so the
// process can exit cleanly.
afterAll(async () => {
  await closeDb();
});
