import { NextResponse } from 'next/server';
import { runStaleCleanup } from '@scooproute/db';
import { removeVendorsOnline } from '@scooproute/redis';
import { createLogger } from '@scooproute/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('cron/cleanup');

/**
 * t41 — presence + stale cleanup, run by the Cloudflare Cron Trigger declared
 * in apps/web/wrangler.jsonc and dispatched by worker/index.ts.
 *
 * Auth mirrors the aggregation job: requires `Authorization: Bearer
 * ${CRON_SECRET}` when the secret is set; with no secret it's allowed only
 * outside production, so a misconfigured prod deploy fails closed.
 *
 * Flips stale vendors offline and expires old demand pins in Postgres (the
 * source of truth), then evicts the dropped vendors from the Redis online set
 * so the fast lookup layer agrees. Redis sync is best-effort and never fails
 * the job.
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
    const result = await runStaleCleanup();

    let presenceEvicted = 0;
    try {
      presenceEvicted = await removeVendorsOnline(result.vendorsOffline);
    } catch (err) {
      log.warn('redis presence eviction failed (non-fatal)', {
        error: err instanceof Error ? err.message : String(err),
      });
    }

    log.info('stale cleanup ran', {
      vendorsOffline: result.vendorsOffline.length,
      pinsExpired: result.pinsExpired,
      presenceEvicted,
    });

    return NextResponse.json({
      ok: true,
      vendorsOffline: result.vendorsOffline.length,
      pinsExpired: result.pinsExpired,
      presenceEvicted,
    });
  } catch (err) {
    log.error('stale cleanup failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ ok: false, error: 'Cleanup failed' }, { status: 500 });
  }
}
