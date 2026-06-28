import { NextResponse } from 'next/server';
import { isPushConfigured } from '@scooproute/push';

export const runtime = 'nodejs';

/**
 * t38 — push availability + the VAPID public key the browser needs to subscribe.
 * Served at runtime (not inlined) so push can be toggled by setting env without
 * a rebuild; the private key never leaves the server.
 */
export async function GET() {
  return NextResponse.json({
    configured: isPushConfigured(),
    publicKey: process.env.VAPID_PUBLIC_KEY ?? null,
  });
}
