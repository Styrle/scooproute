import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../client';
import { scoopRequests } from '../schema/requests';
import { orders } from '../schema/orders';

export interface RequestHistoryItem {
  id: string;
  quantity: number;
  flavorNote: string | null;
  status: 'requested' | 'matched' | 'fulfilled' | 'expired' | 'cancelled';
  createdAt: string;
}

/**
 * A customer's past requests with their outcome (t20). All statuses, newest
 * first — the history tab reads this to show what happened to each pin (still
 * live, a van came, served, expired, or cancelled).
 */
export async function getCustomerRequestHistory(
  customerId: string,
  opts: { limit?: number } = {},
): Promise<RequestHistoryItem[]> {
  const rows = await db
    .select({
      id: scoopRequests.id,
      quantity: scoopRequests.quantity,
      flavorNote: scoopRequests.flavorNote,
      status: scoopRequests.status,
      createdAt: scoopRequests.createdAt,
    })
    .from(scoopRequests)
    .where(eq(scoopRequests.customerId, customerId))
    .orderBy(desc(scoopRequests.createdAt))
    .limit(opts.limit ?? 50);

  return rows.map((r) => ({
    id: r.id,
    quantity: r.quantity,
    flavorNote: r.flavorNote,
    status: r.status,
    createdAt: new Date(r.createdAt).toISOString(),
  }));
}

/** Active (still live) requests for a customer — kept distinct from history. */
export async function getActiveRequestCount(customerId: string): Promise<number> {
  const res = await db.execute(sql`
    SELECT COUNT(*)::int AS c FROM scoop_requests
    WHERE customer_id = ${customerId} AND status = 'requested'
      AND (expires_at IS NULL OR expires_at > now())
  `);
  const row = Array.from(res as unknown as Iterable<{ c: number }>)[0];
  return row?.c ?? 0;
}

/**
 * Withdraw a request before it's served (t48). Customer-scoped and only valid
 * from `requested` or `matched` — a fulfilled/expired/cancelled pin is left
 * alone. Any still-pending order for the request is cancelled in the same
 * transaction so an abandoned checkout can't be paid afterwards. Returns the
 * cancelled status, or null if there was nothing to cancel.
 */
export async function cancelRequestForCustomer(
  requestId: string,
  customerId: string,
): Promise<{ cancelledOrder: boolean } | null> {
  return db.transaction(async (tx) => {
    const [req] = await tx
      .update(scoopRequests)
      .set({ status: 'cancelled', matchedVendorId: null })
      .where(
        and(
          eq(scoopRequests.id, requestId),
          eq(scoopRequests.customerId, customerId),
          inArray(scoopRequests.status, ['requested', 'matched']),
        ),
      )
      .returning({ id: scoopRequests.id });
    if (!req) return null;

    const [ord] = await tx
      .update(orders)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(and(eq(orders.requestId, requestId), eq(orders.status, 'pending')))
      .returning({ id: orders.id });

    return { cancelledOrder: !!ord };
  });
}
