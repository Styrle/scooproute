import { describe, expect, it } from 'vitest';
import { createReview, getVendorRatingSummary } from '@scooproute/db';
import {
  createOrderRaw,
  createRequest,
  createUser,
  createVendor,
  sql,
} from './helpers';

async function seedOrder(opts: {
  status?: 'pending' | 'paid' | 'fulfilled' | 'cancelled' | 'refunded';
} = {}) {
  const customerId = await createUser({ role: 'customer' });
  const { vendorId } = await createVendor();
  const requestId = await createRequest({
    customerId,
    lng: -0.1,
    lat: 51.5,
    status: 'fulfilled',
    matchedVendorId: vendorId,
  });
  const orderId = await createOrderRaw({
    requestId,
    customerId,
    vendorId,
    amountCents: 500,
    status: opts.status ?? 'fulfilled',
  });
  return { customerId, vendorId, requestId, orderId };
}

describe('createReview (t49)', () => {
  it('records a review for a fulfilled, customer-owned order', async () => {
    const { customerId, vendorId, orderId } = await seedOrder();
    const result = await createReview({ orderId, customerId, rating: 5, comment: '  great  ' });
    expect('review' in result).toBe(true);
    if ('review' in result) {
      expect(result.review.rating).toBe(5);
      expect(result.review.vendorId).toBe(vendorId);
      expect(result.review.comment).toBe('great'); // trimmed
    }
  });

  it('refuses an order that is not yet fulfilled', async () => {
    const { customerId, orderId } = await seedOrder({ status: 'paid' });
    expect(await createReview({ orderId, customerId, rating: 5 })).toEqual({
      error: 'not_fulfilled',
    });
  });

  it('refuses an order owned by another customer', async () => {
    const { orderId } = await seedOrder();
    const stranger = await createUser({ role: 'customer' });
    expect(await createReview({ orderId, customerId: stranger, rating: 5 })).toEqual({
      error: 'not_found',
    });
  });

  it('rejects an out-of-range rating before touching the DB', async () => {
    const { customerId, orderId } = await seedOrder();
    expect(await createReview({ orderId, customerId, rating: 6 })).toEqual({ error: 'invalid' });
    expect(await createReview({ orderId, customerId, rating: 0 })).toEqual({ error: 'invalid' });
  });

  it('treats a duplicate submit as a no-op, returning the existing review', async () => {
    const { customerId, orderId } = await seedOrder();
    const first = await createReview({ orderId, customerId, rating: 4 });
    const second = await createReview({ orderId, customerId, rating: 2 });
    expect('review' in first && 'review' in second).toBe(true);
    if ('review' in first && 'review' in second) {
      expect(second.review.id).toBe(first.review.id);
      expect(second.review.rating).toBe(4); // unchanged by the second submit
    }
    const [{ count }] = await sql`SELECT COUNT(*)::int AS count FROM reviews`;
    expect(count).toBe(1);
  });
});

describe('reviews rating CHECK constraint', () => {
  it('rejects a direct insert outside 1–5', async () => {
    const { customerId, vendorId, orderId } = await seedOrder();
    await expect(
      sql`
        INSERT INTO reviews (order_id, customer_id, vendor_id, rating)
        VALUES (${orderId}, ${customerId}, ${vendorId}, 6)
      `,
    ).rejects.toThrow(/reviews_rating_range|check constraint/i);
  });

  it('accepts the boundary values 1 and 5', async () => {
    const a = await seedOrder();
    const b = await seedOrder();
    expect('review' in (await createReview({ orderId: a.orderId, customerId: a.customerId, rating: 1 }))).toBe(true);
    expect('review' in (await createReview({ orderId: b.orderId, customerId: b.customerId, rating: 5 }))).toBe(true);
  });
});

describe('getVendorRatingSummary (t49)', () => {
  it('averages ratings to one decimal', async () => {
    const { vendorId } = await createVendor();
    // Three fulfilled orders for the same vendor, rated 4, 5, 5 → avg 4.7 (rounded).
    for (const rating of [4, 5, 5]) {
      const customerId = await createUser({ role: 'customer' });
      const requestId = await createRequest({
        customerId,
        lng: -0.1,
        lat: 51.5,
        status: 'fulfilled',
        matchedVendorId: vendorId,
      });
      const orderId = await createOrderRaw({
        requestId,
        customerId,
        vendorId,
        amountCents: 500,
        status: 'fulfilled',
      });
      await createReview({ orderId, customerId, rating });
    }
    expect(await getVendorRatingSummary(vendorId)).toEqual({ average: 4.7, count: 3 });
  });

  it('returns null / 0 for a vendor with no reviews', async () => {
    const { vendorId } = await createVendor();
    expect(await getVendorRatingSummary(vendorId)).toEqual({ average: null, count: 0 });
  });
});
