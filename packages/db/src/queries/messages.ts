import { sql, and, eq, asc, isNull } from 'drizzle-orm';
import { db } from '../client';
import { messages } from '../schema/messages';

export type MessageSender = 'customer' | 'vendor';

export interface ThreadMessage {
  id: string;
  sender: MessageSender;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export interface Conversation {
  /** The other party's id: a vendor profile id (customer view) or user id (vendor view). */
  counterpartyId: string;
  counterpartyName: string;
  lastBody: string | null;
  lastAt: string | null;
  unread: number;
}

/**
 * True when a customer and vendor have a real connection — a matched request
 * between them (t30) or an existing message. Sending is gated on this so the
 * thread maps to an actual interaction rather than open-ended contact.
 */
export async function customerVendorLinked(
  customerId: string,
  vendorId: string,
): Promise<boolean> {
  const res = await db.execute(sql`
    SELECT 1 FROM scoop_requests
      WHERE customer_id = ${customerId} AND matched_vendor_id = ${vendorId}
    UNION ALL
    SELECT 1 FROM messages
      WHERE customer_id = ${customerId} AND vendor_id = ${vendorId}
    LIMIT 1
  `);
  return Array.from(res as unknown as Iterable<unknown>).length > 0;
}

/** Full thread for a conversation, oldest first. */
export async function getThread(params: {
  customerId: string;
  vendorId: string;
  limit?: number;
}): Promise<ThreadMessage[]> {
  const rows = await db
    .select({
      id: messages.id,
      sender: messages.sender,
      body: messages.body,
      createdAt: messages.createdAt,
      readAt: messages.readAt,
    })
    .from(messages)
    .where(
      and(eq(messages.customerId, params.customerId), eq(messages.vendorId, params.vendorId)),
    )
    .orderBy(asc(messages.createdAt))
    .limit(params.limit ?? 200);

  return rows.map((r) => ({
    id: r.id,
    sender: r.sender as MessageSender,
    body: r.body,
    createdAt: new Date(r.createdAt).toISOString(),
    readAt: r.readAt ? new Date(r.readAt).toISOString() : null,
  }));
}

/** Persist a message. The caller publishes it live and handles notifications. */
export async function createMessage(params: {
  customerId: string;
  vendorId: string;
  sender: MessageSender;
  body: string;
}): Promise<ThreadMessage> {
  const [row] = await db
    .insert(messages)
    .values({
      customerId: params.customerId,
      vendorId: params.vendorId,
      sender: params.sender,
      body: params.body,
    })
    .returning({
      id: messages.id,
      sender: messages.sender,
      body: messages.body,
      createdAt: messages.createdAt,
      readAt: messages.readAt,
    });
  if (!row) throw new Error('Failed to insert message');

  return {
    id: row.id,
    sender: row.sender as MessageSender,
    body: row.body,
    createdAt: new Date(row.createdAt).toISOString(),
    readAt: row.readAt ? new Date(row.readAt).toISOString() : null,
  };
}

/**
 * Mark the *incoming* messages in a thread as read — i.e. those written by the
 * other side. `reader` is the role opening the thread.
 */
export async function markThreadRead(params: {
  customerId: string;
  vendorId: string;
  reader: MessageSender;
}): Promise<number> {
  const otherSide: MessageSender = params.reader === 'customer' ? 'vendor' : 'customer';
  const res = await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(messages.customerId, params.customerId),
        eq(messages.vendorId, params.vendorId),
        eq(messages.sender, otherSide),
        isNull(messages.readAt),
      ),
    )
    .returning({ id: messages.id });
  return res.length;
}

interface ConversationRow {
  counterparty_id: string;
  counterparty_name: string;
  last_body: string | null;
  last_at: string | Date | null;
  unread: number;
}

/**
 * Conversation list for a customer: every vendor they've messaged or been
 * matched to, with the latest message preview and a count of unread vendor
 * replies. Vendors with a match but no messages yet appear with an empty preview
 * so the customer can open and start the thread.
 */
export async function listCustomerConversations(customerId: string): Promise<Conversation[]> {
  const res = await db.execute(sql`
    WITH pairs AS (
      SELECT DISTINCT customer_id, vendor_id FROM messages WHERE customer_id = ${customerId}
      UNION
      SELECT DISTINCT customer_id, matched_vendor_id AS vendor_id
        FROM scoop_requests
        WHERE customer_id = ${customerId} AND matched_vendor_id IS NOT NULL
    )
    SELECT
      v.id AS counterparty_id,
      v.truck_name AS counterparty_name,
      lm.body AS last_body,
      lm.created_at AS last_at,
      COALESCE(u.unread, 0)::int AS unread
    FROM pairs p
    JOIN vendor_profiles v ON v.id = p.vendor_id
    LEFT JOIN LATERAL (
      SELECT body, created_at FROM messages m
        WHERE m.customer_id = p.customer_id AND m.vendor_id = p.vendor_id
        ORDER BY created_at DESC LIMIT 1
    ) lm ON true
    LEFT JOIN LATERAL (
      SELECT COUNT(*) AS unread FROM messages m
        WHERE m.customer_id = p.customer_id AND m.vendor_id = p.vendor_id
          AND m.sender = 'vendor' AND m.read_at IS NULL
    ) u ON true
    ORDER BY lm.created_at DESC NULLS LAST
  `);
  return mapConversations(res);
}

/** Conversation list for a vendor: customers who've messaged or matched to them. */
export async function listVendorConversations(vendorId: string): Promise<Conversation[]> {
  const res = await db.execute(sql`
    WITH pairs AS (
      SELECT DISTINCT customer_id, vendor_id FROM messages WHERE vendor_id = ${vendorId}
      UNION
      SELECT DISTINCT customer_id, matched_vendor_id AS vendor_id
        FROM scoop_requests
        WHERE matched_vendor_id = ${vendorId}
    )
    SELECT
      cu.id AS counterparty_id,
      COALESCE(cu.name, cu.email) AS counterparty_name,
      lm.body AS last_body,
      lm.created_at AS last_at,
      COALESCE(un.unread, 0)::int AS unread
    FROM pairs p
    JOIN users cu ON cu.id = p.customer_id
    LEFT JOIN LATERAL (
      SELECT body, created_at FROM messages m
        WHERE m.customer_id = p.customer_id AND m.vendor_id = p.vendor_id
        ORDER BY created_at DESC LIMIT 1
    ) lm ON true
    LEFT JOIN LATERAL (
      SELECT COUNT(*) AS unread FROM messages m
        WHERE m.customer_id = p.customer_id AND m.vendor_id = p.vendor_id
          AND m.sender = 'customer' AND m.read_at IS NULL
    ) un ON true
    ORDER BY lm.created_at DESC NULLS LAST
  `);
  return mapConversations(res);
}

/** Distinct customer user-ids that have requests matched to a vendor (t38 fan-out). */
export async function getVendorParty(
  vendorId: string,
): Promise<{ userId: string; truckName: string } | null> {
  const res = await db.execute(sql`
    SELECT user_id, truck_name FROM vendor_profiles WHERE id = ${vendorId} LIMIT 1
  `);
  const row = Array.from(
    res as unknown as Iterable<{ user_id: string; truck_name: string }>,
  )[0];
  return row ? { userId: row.user_id, truckName: row.truck_name } : null;
}

function mapConversations(res: unknown): Conversation[] {
  const rows = Array.from(res as Iterable<ConversationRow>);
  return rows.map((r) => ({
    counterpartyId: r.counterparty_id,
    counterpartyName: r.counterparty_name,
    lastBody: r.last_body,
    lastAt: r.last_at ? new Date(r.last_at as string).toISOString() : null,
    unread: r.unread,
  }));
}
