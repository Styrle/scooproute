import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../client';
import { orders, type Order } from '../schema/orders';

/**
 * A matched request the customer can still pay for, priced from the vendor's
 * in-stock menu average × quantity (t44). Excludes anything already paid; rows
 * with no priceable menu are omitted (can't quote an amount).
 */
export interface PayableRequest {
  requestId: string;
  quantity: number;
  vendorId: string;
  truckName: string;
  amountCents: number;
}

interface PayableRow {
  request_id: string;
  quantity: number;
  vendor_id: string;
  truck_name: string;
  amount_cents: number;
}

export async function listPayableForCustomer(customerId: string): Promise<PayableRequest[]> {
  const res = await db.execute(sql`
    SELECT r.id AS request_id, r.quantity, v.id AS vendor_id, v.truck_name,
           round(r.quantity * a.avg)::int AS amount_cents
    FROM scoop_requests r
    JOIN vendor_profiles v ON v.id = r.matched_vendor_id
    LEFT JOIN orders o ON o.request_id = r.id AND o.status IN ('paid','fulfilled')
    LEFT JOIN LATERAL (
      SELECT AVG(price_cents) AS avg FROM menu_items WHERE vendor_id = v.id AND in_stock = true
    ) a ON true
    WHERE r.customer_id = ${customerId}
      AND r.status = 'matched'
      AND o.id IS NULL
      AND a.avg IS NOT NULL
    ORDER BY r.created_at DESC
  `);
  return Array.from(res as unknown as Iterable<PayableRow>).map((r) => ({
    requestId: r.request_id,
    quantity: r.quantity,
    vendorId: r.vendor_id,
    truckName: r.truck_name,
    amountCents: r.amount_cents,
  }));
}

/** Validate a matched request belongs to the customer; returns its order inputs. */
export async function getMatchedRequestForOrder(
  requestId: string,
  customerId: string,
): Promise<{ quantity: number; vendorId: string } | null> {
  const res = await db.execute(sql`
    SELECT quantity, matched_vendor_id AS vendor_id
    FROM scoop_requests
    WHERE id = ${requestId} AND customer_id = ${customerId}
      AND status = 'matched' AND matched_vendor_id IS NOT NULL
    LIMIT 1
  `);
  const row = Array.from(
    res as unknown as Iterable<{ quantity: number; vendor_id: string }>,
  )[0];
  return row ? { quantity: row.quantity, vendorId: row.vendor_id } : null;
}

/**
 * Create (or reuse) a pending order for a request. The unique `request_id` makes
 * this idempotent: a second checkout attempt updates the session id on the still-
 * pending order rather than creating a duplicate. Never resurrects a paid order.
 */
export async function createOrder(params: {
  requestId: string;
  customerId: string;
  vendorId: string;
  amountCents: number;
  currency?: string;
  stripeSessionId?: string;
}): Promise<Order> {
  const [row] = await db
    .insert(orders)
    .values({
      requestId: params.requestId,
      customerId: params.customerId,
      vendorId: params.vendorId,
      amountCents: params.amountCents,
      currency: params.currency ?? 'gbp',
      stripeSessionId: params.stripeSessionId ?? null,
    })
    .onConflictDoUpdate({
      target: orders.requestId,
      set: { stripeSessionId: params.stripeSessionId ?? null, updatedAt: new Date() },
      // Only touch an order that's still awaiting payment.
      setWhere: sql`${orders.status} = 'pending'`,
    })
    .returning();

  if (row) return row;
  // Conflict where the existing order isn't pending: return it untouched.
  const existing = await db.query.orders.findFirst({
    where: eq(orders.requestId, params.requestId),
  });
  if (!existing) throw new Error('Failed to create order');
  return existing;
}

export async function getOrderForCustomer(
  orderId: string,
  customerId: string,
): Promise<Order | null> {
  const row = await db.query.orders.findFirst({
    where: and(eq(orders.id, orderId), eq(orders.customerId, customerId)),
  });
  return row ?? null;
}

export async function getOrderBySession(sessionId: string): Promise<Order | null> {
  const row = await db.query.orders.findFirst({
    where: eq(orders.stripeSessionId, sessionId),
  });
  return row ?? null;
}

/** Mark a pending order paid via its Stripe session (webhook). Idempotent. */
export async function markOrderPaidBySession(
  sessionId: string,
  paymentIntentId: string | null,
): Promise<Order | null> {
  const [row] = await db
    .update(orders)
    .set({ status: 'paid', stripePaymentIntentId: paymentIntentId, updatedAt: new Date() })
    .where(and(eq(orders.stripeSessionId, sessionId), eq(orders.status, 'pending')))
    .returning();
  return row ?? null;
}

/** Mark a pending order paid by id (dev path when Stripe isn't configured). */
export async function markOrderPaidById(
  orderId: string,
  customerId: string,
): Promise<Order | null> {
  const [row] = await db
    .update(orders)
    .set({ status: 'paid', updatedAt: new Date() })
    .where(
      and(
        eq(orders.id, orderId),
        eq(orders.customerId, customerId),
        eq(orders.status, 'pending'),
      ),
    )
    .returning();
  return row ?? null;
}

/** When stops are completed (t40), flip any paid orders for those requests to fulfilled. */
export async function markOrdersFulfilledByRequestIds(requestIds: string[]): Promise<number> {
  if (requestIds.length === 0) return 0;
  const rows = await db
    .update(orders)
    .set({ status: 'fulfilled', updatedAt: new Date() })
    .where(and(inArray(orders.requestId, requestIds), eq(orders.status, 'paid')))
    .returning({ id: orders.id });
  return rows.length;
}

/**
 * Cancel a pending order before payment (t48). Customer-scoped and gated on
 * `status = 'pending'` so a paid order can never be silently voided — that path
 * is a refund. Returns the cancelled order, or null if nothing was pending.
 */
export async function cancelPendingOrderForCustomer(
  requestId: string,
  customerId: string,
): Promise<Order | null> {
  const [row] = await db
    .update(orders)
    .set({ status: 'cancelled', updatedAt: new Date() })
    .where(
      and(
        eq(orders.requestId, requestId),
        eq(orders.customerId, customerId),
        eq(orders.status, 'pending'),
      ),
    )
    .returning();
  return row ?? null;
}

/** Fetch a vendor's order by id (refund flow, t48). */
export async function getVendorOrder(orderId: string, vendorId: string): Promise<Order | null> {
  const row = await db.query.orders.findFirst({
    where: and(eq(orders.id, orderId), eq(orders.vendorId, vendorId)),
  });
  return row ?? null;
}

/**
 * Mark a vendor's paid order refunded (t48). Gated on `status = 'paid'` so a
 * fulfilled or already-refunded order isn't reversed; idempotent under retries.
 * The caller issues the Stripe refund first (or the dev path), then records it.
 */
export async function markOrderRefunded(orderId: string, vendorId: string): Promise<Order | null> {
  const [row] = await db
    .update(orders)
    .set({ status: 'refunded', updatedAt: new Date() })
    .where(
      and(eq(orders.id, orderId), eq(orders.vendorId, vendorId), eq(orders.status, 'paid')),
    )
    .returning();
  return row ?? null;
}

export interface SalesRow {
  orderId: string;
  createdAt: string;
  flavorNote: string | null;
  quantity: number;
  amountCents: number;
  currency: string;
  status: Order['status'];
}

export interface FlavourTotal {
  flavorNote: string;
  count: number;
  scoops: number;
  cents: number;
}

export interface SalesReport {
  rows: SalesRow[];
  byFlavour: FlavourTotal[];
  totalCents: number;
  count: number;
}

interface SalesRowSql {
  order_id: string;
  created_at: string | Date;
  flavor_note: string | null;
  quantity: number;
  amount_cents: number;
  currency: string;
  status: Order['status'];
}

/**
 * Vendor sales report (t46): every paid/fulfilled/refunded order with its
 * request's flavour note, plus a per-flavour rollup. Counts only paid +
 * fulfilled toward the money total (refunds are shown but excluded from takings).
 * Optional `from`/`to` bound the report by order creation time.
 */
export async function getVendorSalesReport(
  vendorId: string,
  opts: { from?: Date; to?: Date } = {},
): Promise<SalesReport> {
  // postgres.js binds Date oddly through drizzle's raw `sql` — pass ISO strings
  // and cast to timestamptz in SQL.
  const from = opts.from ? opts.from.toISOString() : null;
  const to = opts.to ? opts.to.toISOString() : null;
  const res = await db.execute(sql`
    SELECT o.id AS order_id, o.created_at, r.flavor_note, r.quantity,
           o.amount_cents, o.currency, o.status
    FROM orders o
    JOIN scoop_requests r ON r.id = o.request_id
    WHERE o.vendor_id = ${vendorId}
      AND o.status IN ('paid', 'fulfilled', 'refunded')
      AND (${from}::timestamptz IS NULL OR o.created_at >= ${from})
      AND (${to}::timestamptz IS NULL OR o.created_at < ${to})
    ORDER BY o.created_at DESC
  `);
  const rows = Array.from(res as unknown as Iterable<SalesRowSql>).map((r) => ({
    orderId: r.order_id,
    createdAt: new Date(r.created_at as string).toISOString(),
    flavorNote: r.flavor_note,
    quantity: r.quantity,
    amountCents: r.amount_cents,
    currency: r.currency,
    status: r.status,
  }));

  const flavours = new Map<string, FlavourTotal>();
  let totalCents = 0;
  let count = 0;
  for (const row of rows) {
    const earns = row.status === 'paid' || row.status === 'fulfilled';
    if (earns) {
      totalCents += row.amountCents;
      count += 1;
    }
    const key = row.flavorNote?.trim() || 'Unspecified';
    const f = flavours.get(key) ?? { flavorNote: key, count: 0, scoops: 0, cents: 0 };
    if (earns) {
      f.count += 1;
      f.scoops += row.quantity;
      f.cents += row.amountCents;
    }
    flavours.set(key, f);
  }
  const byFlavour = Array.from(flavours.values())
    .filter((f) => f.count > 0)
    .sort((a, b) => b.cents - a.cents);

  return { rows, byFlavour, totalCents, count };
}

/** Default daily earnings target (minor units) for the goal bar (t45). */
export const DEFAULT_DAILY_GOAL_CENTS = 15_000;

export interface VendorEarnings {
  today: { cents: number; count: number };
  yesterday: { cents: number; count: number };
  goalCents: number;
}

interface EarningsRow {
  today_cents: number;
  today_count: number;
  yest_cents: number;
  yest_count: number;
}

/**
 * Vendor earnings for the dashboard (t45): paid/fulfilled order totals for today
 * vs yesterday, by `created_at` day, plus the daily goal. Day boundaries use the
 * server clock (UTC) — fine for an MVP; a per-vendor timezone can refine it.
 */
export async function getVendorEarnings(
  vendorId: string,
  opts: { goalCents?: number } = {},
): Promise<VendorEarnings> {
  const res = await db.execute(sql`
    SELECT
      COALESCE(SUM(amount_cents) FILTER (WHERE created_at >= date_trunc('day', now())), 0)::int AS today_cents,
      COUNT(*) FILTER (WHERE created_at >= date_trunc('day', now()))::int AS today_count,
      COALESCE(SUM(amount_cents) FILTER (
        WHERE created_at >= date_trunc('day', now()) - interval '1 day'
          AND created_at < date_trunc('day', now())
      ), 0)::int AS yest_cents,
      COUNT(*) FILTER (
        WHERE created_at >= date_trunc('day', now()) - interval '1 day'
          AND created_at < date_trunc('day', now())
      )::int AS yest_count
    FROM orders
    WHERE vendor_id = ${vendorId} AND status IN ('paid', 'fulfilled')
  `);
  const r = Array.from(res as unknown as Iterable<EarningsRow>)[0];
  return {
    today: { cents: r?.today_cents ?? 0, count: r?.today_count ?? 0 },
    yesterday: { cents: r?.yest_cents ?? 0, count: r?.yest_count ?? 0 },
    goalCents: opts.goalCents ?? DEFAULT_DAILY_GOAL_CENTS,
  };
}

export interface Receipt {
  orderId: string;
  truckName: string;
  quantity: number;
  flavorNote: string | null;
  amountCents: number;
  currency: string;
  status: 'pending' | 'paid' | 'fulfilled' | 'cancelled' | 'refunded';
  createdAt: string;
  /** t49 — set when the order is fulfilled and not yet reviewed. */
  reviewable: boolean;
  /** t49 — the customer's star rating once left, else null. */
  rating: number | null;
}

interface ReceiptRow {
  order_id: string;
  truck_name: string;
  quantity: number;
  flavor_note: string | null;
  amount_cents: number;
  currency: string;
  status: Receipt['status'];
  created_at: string | Date;
  rating: number | null;
}

function mapReceipt(r: ReceiptRow): Receipt {
  return {
    orderId: r.order_id,
    truckName: r.truck_name,
    quantity: r.quantity,
    flavorNote: r.flavor_note,
    amountCents: r.amount_cents,
    currency: r.currency,
    status: r.status,
    createdAt: new Date(r.created_at as string).toISOString(),
    rating: r.rating,
    reviewable: r.status === 'fulfilled' && r.rating == null,
  };
}

const RECEIPT_SELECT = sql`
  SELECT o.id AS order_id, v.truck_name, r.quantity, r.flavor_note,
         o.amount_cents, o.currency, o.status, o.created_at, rv.rating
  FROM orders o
  JOIN vendor_profiles v ON v.id = o.vendor_id
  JOIN scoop_requests r ON r.id = o.request_id
  LEFT JOIN reviews rv ON rv.order_id = o.id
`;

/** A customer's order receipts (t47), newest first — their durable record. */
export async function getCustomerReceipts(customerId: string): Promise<Receipt[]> {
  const res = await db.execute(sql`
    ${RECEIPT_SELECT}
    WHERE o.customer_id = ${customerId}
      AND o.status IN ('paid', 'fulfilled', 'refunded')
    ORDER BY o.created_at DESC
    LIMIT 50
  `);
  return Array.from(res as unknown as Iterable<ReceiptRow>).map(mapReceipt);
}

/** One receipt by Stripe session, scoped to the customer (Checkout return, t47). */
export async function getReceiptBySessionForCustomer(
  sessionId: string,
  customerId: string,
): Promise<Receipt | null> {
  const res = await db.execute(sql`
    ${RECEIPT_SELECT}
    WHERE o.stripe_session_id = ${sessionId} AND o.customer_id = ${customerId}
    LIMIT 1
  `);
  const row = Array.from(res as unknown as Iterable<ReceiptRow>)[0];
  return row ? mapReceipt(row) : null;
}
