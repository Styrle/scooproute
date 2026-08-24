import { NextResponse } from 'next/server';
import { isDemoMode } from '@/lib/demo/mode';
import { DEMO_ROLE_COOKIE } from '@/lib/demo/cookie';
import { resetDemoState } from '@/lib/demo/store';

export const runtime = 'nodejs';

/** Leave the demo: clear the role cookie, discard demo edits, back to the marketing site. */
export async function GET(req: Request) {
  if (!isDemoMode()) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  resetDemoState();
  const res = NextResponse.redirect(new URL('/', new URL(req.url).origin));
  res.cookies.delete(DEMO_ROLE_COOKIE);
  return res;
}
