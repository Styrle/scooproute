import { and, eq, sql } from 'drizzle-orm';
import { db } from '../client';
import { reviews, type Review } from '../schema/reviews';
import { orders } from '../schema/orders';

export interface VendorRatingSummary {
  /** Mean rating rounded to one decimal, or null when there are no reviews. */
  average: number | null;
  count: number;
}

/**
 * Create a review for a fulfilled order (t49). Validates that the order belongs
 * to the customer and is `fulfilled` before inserting, and resolves the vendor
 * from the order so a customer can't review on someone else's behalf. The unique
 * `order_id` makes a second submit a no-op (returns the existing review).
 */
export async function createReview(params: {
  orderId: string;
  customerId: string;
  rating: number;
  comment?: string | null;
}): Promise<{ review: Review } | { error: 'not_found' | 'not_fulfilled' | 'invalid' }> {
  if (!Number.isInteger(params.rating) || params.rating < 1 || params.rating > 5) {
    return { error: 'invalid' };
  }

  const order = await db.query.orders.findFirst({
    where: and(eq(orders.id, params.orderId), eq(orders.customerId, params.customerId)),
  });
  if (!order) return { error: 'not_found' };
  if (order.status !== 'fulfilled') return { error: 'not_fulfilled' };

  const [row] = await db
    .insert(reviews)
    .values({
      orderId: order.id,
      customerId: params.customerId,
      vendorId: order.vendorId,
      rating: params.rating,
      comment: params.comment?.trim() ? params.comment.trim() : null,
    })
    .onConflictDoNothing({ target: reviews.orderId })
    .returning();

  if (row) return { review: row };

  // Already reviewed — return the existing one rather than erroring.
  const existing = await db.query.reviews.findFirst({ where: eq(reviews.orderId, order.id) });
  if (!existing) return { error: 'not_found' };
  return { review: existing };
}

/** Aggregate star rating for a vendor — drives the reputation summary (t49). */
export async function getVendorRatingSummary(vendorId: string): Promise<VendorRatingSummary> {
  const res = await db.execute(sql`
    SELECT ROUND(AVG(rating)::numeric, 1)::float8 AS average, COUNT(*)::int AS count
    FROM reviews WHERE vendor_id = ${vendorId}
  `);
  const row = Array.from(res as unknown as Iterable<{ average: number | null; count: number }>)[0];
  return { average: row?.average ?? null, count: row?.count ?? 0 };
}
