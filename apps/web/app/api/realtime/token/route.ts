import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isRealtimeConfigured, createTokenRequest } from '@scooproute/realtime';
import { isDemoMode } from '@/lib/demo/mode';

export const runtime = 'nodejs';

/**
 * t33 — issues a short-lived Ably token request scoped to the signed-in user.
 * Browser clients authenticate with this, so the Ably API key never leaves the
 * server. 503 when realtime isn't configured lets the client stay disabled.
 */
export async function GET() {
  // Demo mode has no live feed to join — the client degrades to polling.
  if (isDemoMode() || !isRealtimeConfigured()) {
    return NextResponse.json({ error: 'Realtime not configured' }, { status: 503 });
  }

  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const tokenRequest = await createTokenRequest(session.user.email);
  return NextResponse.json(tokenRequest);
}
