import 'dotenv/config';
import { runDemandAggregation } from './queries/aggregate';
import { assertDbEnv } from './client';

/**
 * One-shot demand aggregation pass (t37), runnable outside Vercel Cron:
 *   npm run db:aggregate
 *
 * Useful for local development and as a fallback scheduler (any cron/queue that
 * can run a command). The hosted path is the `/api/cron/aggregate-demand` route
 * driven by Vercel Cron, which additionally publishes the realtime feed.
 */
async function main() {
  assertDbEnv();
  const result = await runDemandAggregation();
  console.log(
    `✅ Demand aggregated at ${result.computedAt}: ` +
      `${result.totals.zones} zones, ${result.totals.requests} requests, ` +
      `${result.totals.scoops} scoops (pruned ${result.pruned} old rows)`,
  );
}

main().catch((err) => {
  console.error('❌ Demand aggregation failed');
  console.error(err);
  process.exit(1);
});
