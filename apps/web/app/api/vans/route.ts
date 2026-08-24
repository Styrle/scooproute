import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getOnlineVans } from '@scooproute/db';
import { createLogger } from '@scooproute/logger';
import { isDemoMode } from '@/lib/demo/mode';
import { demoOnlineVans } from '@/lib/demo/fixtures';

export const runtime = 'nodejs';

const log = createLogger('api/vans');

/** t34 — online vans with last-known location for the customer map. */
export async function GET() {
  if (isDemoMode()) return NextResponse.json({ vans: demoOnlineVans() });

  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const vans = await getOnlineVans();
    return NextResponse.json({ vans });
  } catch (err) {
    log.error('failed to load online vans', {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ vans: [] });
  }
}
