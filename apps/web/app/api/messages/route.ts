import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import {
  db,
  users,
  getThread,
  createMessage,
  markThreadRead,
  customerVendorLinked,
  listCustomerConversations,
  listVendorConversations,
  getVendorParty,
  type MessageSender,
} from '@scooproute/db';
import { publish, channels } from '@scooproute/realtime';
import { createLogger } from '@scooproute/logger';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { notifyUsers } from '@/lib/push/notify';
import { isDemoMode } from '@/lib/demo/mode';
import { demoCustomerConversations, demoVendorConversations } from '@/lib/demo/fixtures';
import { addDemoMessage, getDemoThread } from '@/lib/demo/store';

export const runtime = 'nodejs';

const log = createLogger('api/messages');

async function resolveUserByEmail(email: string) {
  return db.query.users.findFirst({ where: eq(users.email, email) });
}

/**
 * Resolve the signed-in user into a conversation party. Customers act as the
 * `customer` side (their user id); vendors act as the `vendor` side (their
 * profile id). `counterparty` is the id of the other side passed by the client.
 */
async function resolveParties(
  email: string,
  role: string,
  counterparty: string,
): Promise<{ customerId: string; vendorId: string; sender: MessageSender } | null> {
  if (role === 'vendor') {
    const ctx = await getVendorContextByEmail(email);
    if (!ctx?.profile) return null;
    return { customerId: counterparty, vendorId: ctx.profile.id, sender: 'vendor' };
  }
  const user = await resolveUserByEmail(email);
  if (!user) return null;
  return { customerId: user.id, vendorId: counterparty, sender: 'customer' };
}

/**
 * t39 — messaging reads. With `?with=<id>` returns a thread (and marks the
 * incoming side read); without it returns the caller's conversation list.
 */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const role = session.user.role;
  const withId = new URL(req.url).searchParams.get('with');

  if (isDemoMode()) {
    if (!withId) {
      return NextResponse.json({
        conversations: role === 'vendor' ? demoVendorConversations() : demoCustomerConversations(),
      });
    }
    return NextResponse.json({ messages: getDemoThread() });
  }

  // Conversation list.
  if (!withId) {
    if (role === 'vendor') {
      const ctx = await getVendorContextByEmail(session.user.email);
      if (!ctx?.profile) return NextResponse.json({ conversations: [] });
      return NextResponse.json({ conversations: await listVendorConversations(ctx.profile.id) });
    }
    const user = await resolveUserByEmail(session.user.email);
    if (!user) return NextResponse.json({ conversations: [] });
    return NextResponse.json({ conversations: await listCustomerConversations(user.id) });
  }

  // Single thread.
  const parties = await resolveParties(session.user.email, role, withId);
  if (!parties) return NextResponse.json({ messages: [] });

  const messages = await getThread({
    customerId: parties.customerId,
    vendorId: parties.vendorId,
  });
  // Opening the thread clears the unread badge for the reader's incoming side.
  await markThreadRead({
    customerId: parties.customerId,
    vendorId: parties.vendorId,
    reader: parties.sender,
  }).catch(() => {});

  return NextResponse.json({ messages });
}

const SendSchema = z.object({
  to: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
});

/** t39 — send a message: persist, broadcast live, and notify the counterparty. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const parsed = SendSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid message', issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  if (isDemoMode()) {
    const message = addDemoMessage(
      session.user.role === 'vendor' ? 'vendor' : 'customer',
      parsed.data.body,
    );
    return NextResponse.json({ message }, { status: 201 });
  }

  const parties = await resolveParties(session.user.email, session.user.role, parsed.data.to);
  if (!parties) {
    return NextResponse.json({ error: 'Could not resolve conversation' }, { status: 404 });
  }

  // Gate on a real customer↔vendor link (a match or an existing thread).
  const linked = await customerVendorLinked(parties.customerId, parties.vendorId);
  if (!linked) {
    return NextResponse.json(
      { error: 'You can only message after being matched.' },
      { status: 403 },
    );
  }

  const message = await createMessage({
    customerId: parties.customerId,
    vendorId: parties.vendorId,
    sender: parties.sender,
    body: parsed.data.body,
  });

  // Broadcast to the shared conversation channel (no-op without Ably).
  await publish(channels.conversation(parties.customerId, parties.vendorId), 'message', message);

  // Notify the *other* side (best-effort).
  try {
    const vendorParty = await getVendorParty(parties.vendorId);
    if (parties.sender === 'customer' && vendorParty) {
      await notifyUsers([vendorParty.userId], {
        title: 'New message',
        body: parsed.data.body,
        url: '/vendor/messages',
        tag: `convo:${parties.customerId}:${parties.vendorId}`,
      });
    } else if (parties.sender === 'vendor') {
      await notifyUsers([parties.customerId], {
        title: vendorParty ? vendorParty.truckName : 'New message',
        body: parsed.data.body,
        url: '/messages',
        tag: `convo:${parties.customerId}:${parties.vendorId}`,
      });
    }
  } catch (err) {
    log.warn('message push failed (non-fatal)', {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return NextResponse.json({ message }, { status: 201 });
}
