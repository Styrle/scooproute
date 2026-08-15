import { describe, expect, it } from 'vitest';
import {
  listPayableForCustomer,
  getMatchedRequestForOrder,
  createOrder,
  getOrderForCustomer,
  getOrderBySession,
  markOrderPaidById,
  markOrderPaidBySession,
  markOrdersFulfilledByRequestIds,
} from '@scooproute/db';
import {
  createMenuItem,
  createRequest,
  createUser,
  createVendor,
  orderStatus,
} from './helpers';

/** Seed a matched request from a customer to a vendor with a priced in-stock menu. */
async function seedMatched(opts: { quantity?: number; prices?: number[] } = {}) {
  const customerId = await createUser({ role: 'customer' });
  const { vendorId } = await createVendor();
  for (const p of opts.prices ?? [200, 400]) {
    await createMenuItem({ vendorId, priceCents: p });
  }
  const requestId = await createRequest({
    customerId,
    lng: -0.1,
    lat: 51.5,
    quantity: opts.quantity ?? 3,
    status: 'matched',
    matchedVendorId: vendorId,
  });
  return { customerId, vendorId, requestId };
}

describe('order pricing + lifecycle', () => {
  it('prices a payable request at quantity × in-stock menu average', async () => {
    // in-stock avg = (200+400)/2 = 300; an out-of-stock item is ignored.
    const customerId = await createUser({ role: 'customer' });
    const { vendorId } = await createVendor({ truckName: 'Cone Zone' });
    await createMenuItem({ vendorId, priceCents: 200 });
    await createMenuItem({ vendorId, priceCents: 400 });
    await createMenuItem({ vendorId, priceCents: 9999, inStock: false });
    const requestId = await createRequest({
      customerId,
      lng: -0.1,
      lat: 51.5,
      quantity: 3,
      status: 'matched',
      matchedVendorId: vendorId,
    });

    const payable = await listPayableForCustomer(customerId);
    expect(payable).toHaveLength(1);
    expect(payable[0]).toMatchObject({
      requestId,
      vendorId,
      truckName: 'Cone Zone',
      quantity: 3,
      amountCents: 900, // round(3 × 300)
    });
  });

  it('omits requests from a vendor with no priceable in-stock menu', async () => {
    const customerId = await createUser({ role: 'customer' });
    const { vendorId } = await createVendor();
    await createMenuItem({ vendorId, priceCents: 500, inStock: false });
    await createRequest({
      customerId,
      lng: -0.1,
      lat: 51.5,
      status: 'matched',
      matchedVendorId: vendorId,
    });
    expect(await listPayableForCustomer(customerId)).toHaveLength(0);
  });

  it('resolves a matched request for ordering, and rejects unmatched ones', async () => {
    const { customerId, vendorId, requestId } = await seedMatched();
    expect(await getMatchedRequestForOrder(requestId, customerId)).toEqual({
      quantity: 3,
      vendorId,
    });
    // Wrong customer.
    const other = await createUser({ role: 'customer' });
    expect(await getMatchedRequestForOrder(requestId, other)).toBeNull();
  });

  it('runs create → pay → fulfil', async () => {
    const { customerId, vendorId, requestId } = await seedMatched();

    const order = await createOrder({ requestId, customerId, vendorId, amountCents: 900 });
    expect(order.status).toBe('pending');
    expect(order.amountCents).toBe(900);

    const paid = await markOrderPaidById(order.id, customerId);
    expect(paid?.status).toBe('paid');

    const fulfilled = await markOrdersFulfilledByRequestIds([requestId]);
    expect(fulfilled).toBe(1);
    expect(await orderStatus(order.id)).toBe('fulfilled');
  });

  it('keeps one order per request (idempotent create) and never resurrects a paid order', async () => {
    const { customerId, vendorId, requestId } = await seedMatched();

    const first = await createOrder({
      requestId,
      customerId,
      vendorId,
      amountCents: 900,
      stripeSessionId: 'sess_a',
    });
    const second = await createOrder({
      requestId,
      customerId,
      vendorId,
      amountCents: 900,
      stripeSessionId: 'sess_b',
    });
    expect(second.id).toBe(first.id); // same order, session updated
    expect(second.stripeSessionId).toBe('sess_b');

    await markOrderPaidById(first.id, customerId);

    // A late checkout attempt must not move a paid order back to pending.
    const third = await createOrder({
      requestId,
      customerId,
      vendorId,
      amountCents: 900,
      stripeSessionId: 'sess_c',
    });
    expect(third.id).toBe(first.id);
    expect(third.status).toBe('paid');
    // The session captured at payment time (sess_b) is left untouched — a late
    // checkout attempt can't overwrite it because the conflict update is gated
    // on status = 'pending'.
    expect(third.stripeSessionId).toBe('sess_b');
  });

  it('pays-by-session and fulfils idempotently', async () => {
    const { customerId, vendorId, requestId } = await seedMatched();
    await createOrder({
      requestId,
      customerId,
      vendorId,
      amountCents: 900,
      stripeSessionId: 'sess_x',
    });

    const paid = await markOrderPaidBySession('sess_x', 'pi_123');
    expect(paid?.status).toBe('paid');
    expect(paid?.stripePaymentIntentId).toBe('pi_123');

    // Replaying the same webhook is a no-op.
    expect(await markOrderPaidBySession('sess_x', 'pi_123')).toBeNull();

    expect(await markOrdersFulfilledByRequestIds([requestId])).toBe(1);
    // Already fulfilled → second sweep affects nothing.
    expect(await markOrdersFulfilledByRequestIds([requestId])).toBe(0);
  });

  it('scopes order reads to the owning customer', async () => {
    const { customerId, vendorId, requestId } = await seedMatched();
    const order = await createOrder({
      requestId,
      customerId,
      vendorId,
      amountCents: 900,
      stripeSessionId: 'sess_scope',
    });

    expect((await getOrderForCustomer(order.id, customerId))?.id).toBe(order.id);
    const other = await createUser({ role: 'customer' });
    expect(await getOrderForCustomer(order.id, other)).toBeNull();
    expect((await getOrderBySession('sess_scope'))?.id).toBe(order.id);
  });
});
