import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { isRealtimeConfigured, createTokenRequest } from '@scooproute/realtime';

export const runtime = 'nodejs';

/**
 * t33 — issues a short-lived Ably token request scoped to the signed-in user.
 * Browser clients authenticate with this, so the Ably API key never leaves the
 * server. 503 when realtime isn't configured lets the client stay disabled.
 */
export async function GET() {
  if (!isRealtimeConfigured()) {
    return NextResponse.json({ error: 'Realtime not configured' }, { status: 503 });
  }

  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const tokenRequest = await createTokenRequest(session.user.email);
  return NextResponse.json(tokenRequest);
}
