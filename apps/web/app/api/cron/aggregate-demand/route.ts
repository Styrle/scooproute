import { NextResponse } from 'next/server';
import { runDemandAggregation } from '@scooproute/db';
import { publish, channels } from '@scooproute/realtime';
import { createLogger } from '@scooproute/logger';

export const runtime = 'nodejs';
// Never cache a job invocation.
export const dynamic = 'force-dynamic';

const log = createLogger('cron/aggregate-demand');

/**
 * t37 — demand aggregation job, run by the Cloudflare Cron Trigger declared in
 * apps/web/wrangler.jsonc and dispatched by worker/index.ts.
 *
 * Auth: the scheduled handler attaches `Authorization: Bearer ${CRON_SECRET}`
 * when the secret is set. We require a match whenever CRON_SECRET is present;
 * with no secret we allow it only outside production, so a misconfigured prod
 * deploy fails closed rather than exposing an open trigger.
 *
 * After persisting the snapshot it publishes one `demand:feed` update over Ably
 * (a no-op without ABLY_API_KEY) so vendor dashboards can refresh from a single
 * push instead of each client polling.
 */
function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    return req.headers.get('authorization') === `Bearer ${secret}`;
  }
  return process.env.NODE_ENV !== 'production';
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await runDemandAggregation();

    const published = await publish(channels.demandFeed(), 'update', {
      computedAt: result.computedAt,
      totals: result.totals,
    });

    log.info('demand aggregated', {
      zones: result.totals.zones,
      requests: result.totals.requests,
      scoops: result.totals.scoops,
      pruned: result.pruned,
      published,
    });

    return NextResponse.json({
      ok: true,
      computedAt: result.computedAt,
      totals: result.totals,
      pruned: result.pruned,
      published,
    });
  } catch (err) {
    log.error('demand aggregation failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ ok: false, error: 'Aggregation failed' }, { status: 500 });
  }
}
