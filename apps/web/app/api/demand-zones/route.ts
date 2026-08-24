import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getDemandClusters } from '@scooproute/db';
import { createLogger } from '@scooproute/logger';
import { isDemoMode } from '@/lib/demo/mode';
import { demoDemandClusters } from '@/lib/demo/fixtures';

export const runtime = 'nodejs';

const log = createLogger('api/demand-zones');

/** Parse an optional `bbox=west,south,east,north` query param. */
function parseBbox(raw: string | null): [number, number, number, number] | undefined {
  if (!raw) return undefined;
  const parts = raw.split(',').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return undefined;
  return parts as [number, number, number, number];
}

/**
 * t18 — high-demand zone display. Returns live demand pins aggregated into
 * snap-to-grid clusters ("N people want ice cream here"). Aggregate counts
 * only — never individual customers or pins.
 */
export async function GET(req: Request) {
  // Demo zones ignore the viewport filter so they are always on screen.
  if (isDemoMode()) return NextResponse.json({ zones: demoDemandClusters() });

  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const bbox = parseBbox(url.searchParams.get('bbox'));
  const minRaw = Number(url.searchParams.get('min'));
  const minCount = Number.isInteger(minRaw) && minRaw >= 1 ? minRaw : 2;

  try {
    const zones = await getDemandClusters({ bbox, minCount });
    return NextResponse.json({ zones });
  } catch (err) {
    // Non-critical overlay: degrade to an empty result if the DB is unreachable
    // (mirrors how the map tolerates a missing connection in development).
    log.error('demand zone aggregation failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ zones: [] });
  }
}
