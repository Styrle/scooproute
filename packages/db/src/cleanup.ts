import 'dotenv/config';
import { runStaleCleanup } from './queries/cleanup';
import { assertDbEnv } from './client';

/**
 * One-shot presence + stale cleanup pass (t41), runnable outside Vercel Cron:
 *   npm run db:cleanup
 *
 * Does not touch Redis (the hosted /api/cron/cleanup route mirrors evictions
 * into the online set); pure Postgres so it runs anywhere with a DATABASE_URL.
 */
async function main() {
  assertDbEnv();
  const r = await runStaleCleanup();
  console.log(
    `✅ Cleanup done: ${r.vendorsOffline.length} vendor(s) taken offline, ` +
      `${r.pinsExpired} stale pin(s) expired`,
  );
}

main().catch((err) => {
  console.error('❌ Cleanup failed');
  console.error(err);
  process.exit(1);
});
