import { describe, expect, it } from 'vitest';
import {
  cancelPendingOrderForCustomer,
  cancelRequestForCustomer,
  markOrderRefunded,
} from '@scooproute/db';
import {
  createOrderRaw,
  createRequest,
  createUser,
  createVendor,
  orderStatus,
  requestRow,
} from './helpers';

async function seed(opts: {
  requestStatus?: 'requested' | 'matched' | 'fulfilled' | 'expired' | 'cancelled';
  orderStatus?: 'pending' | 'paid' | 'fulfilled' | 'cancelled' | 'refunded';
} = {}) {
  const customerId = await createUser({ role: 'customer' });
  const { vendorId } = await createVendor();
  const requestId = await createRequest({
    customerId,
    lng: -0.1,
    lat: 51.5,
    status: opts.requestStatus ?? 'matched',
    matchedVendorId: vendorId,
  });
  const orderId = opts.orderStatus
    ? await createOrderRaw({
        requestId,
        customerId,
        vendorId,
        amountCents: 500,
        status: opts.orderStatus,
        stripePaymentIntentId: 'pi_seed',
      })
    : null;
  return { customerId, vendorId, requestId, orderId };
}

describe('cancelPendingOrderForCustomer', () => {
  it('voids a pending order', async () => {
    const { customerId, requestId, orderId } = await seed({ orderStatus: 'pending' });
    const cancelled = await cancelPendingOrderForCustomer(requestId, customerId);
    expect(cancelled?.status).toBe('cancelled');
    expect(await orderStatus(orderId!)).toBe('cancelled');
  });

  it('refuses to silently void a paid order', async () => {
    const { customerId, requestId, orderId } = await seed({ orderStatus: 'paid' });
    expect(await cancelPendingOrderForCustomer(requestId, customerId)).toBeNull();
    expect(await orderStatus(orderId!)).toBe('paid');
  });

  it('is customer-scoped', async () => {
    const { requestId, orderId } = await seed({ orderStatus: 'pending' });
    const stranger = await createUser({ role: 'customer' });
    expect(await cancelPendingOrderForCustomer(requestId, stranger)).toBeNull();
    expect(await orderStatus(orderId!)).toBe('pending');
  });
});

describe('cancelRequestForCustomer (transactional, t48)', () => {
  it('cancels the request, clears the matched vendor, and voids the pending order together', async () => {
    const { customerId, requestId, orderId } = await seed({
      requestStatus: 'matched',
      orderStatus: 'pending',
    });
    const result = await cancelRequestForCustomer(requestId, customerId);
    expect(result).toEqual({ cancelledOrder: true });

    const req = await requestRow(requestId);
    expect(req?.status).toBe('cancelled');
    expect(req?.matched_vendor_id).toBeNull();
    expect(await orderStatus(orderId!)).toBe('cancelled');
  });

  it('cancels a live (requested) pin with no order', async () => {
    const { customerId, requestId } = await seed({ requestStatus: 'requested' });
    expect(await cancelRequestForCustomer(requestId, customerId)).toEqual({
      cancelledOrder: false,
    });
    expect((await requestRow(requestId))?.status).toBe('cancelled');
  });

  it('refuses a fulfilled request and leaves a paid order intact', async () => {
    const { customerId, requestId, orderId } = await seed({
      requestStatus: 'fulfilled',
      orderStatus: 'paid',
    });
    expect(await cancelRequestForCustomer(requestId, customerId)).toBeNull();
    expect((await requestRow(requestId))?.status).toBe('fulfilled');
    expect(await orderStatus(orderId!)).toBe('paid');
  });

  it('refuses an expired request', async () => {
    const { customerId, requestId } = await seed({ requestStatus: 'expired' });
    expect(await cancelRequestForCustomer(requestId, customerId)).toBeNull();
    expect((await requestRow(requestId))?.status).toBe('expired');
  });
});

describe('markOrderRefunded (t48)', () => {
  it('flips a paid order to refunded', async () => {
    const { vendorId, orderId } = await seed({ orderStatus: 'paid' });
    const refunded = await markOrderRefunded(orderId!, vendorId);
    expect(refunded?.status).toBe('refunded');
  });

  it('is idempotent — a second refund is a no-op', async () => {
    const { vendorId, orderId } = await seed({ orderStatus: 'paid' });
    expect((await markOrderRefunded(orderId!, vendorId))?.status).toBe('refunded');
    expect(await markOrderRefunded(orderId!, vendorId)).toBeNull();
    expect(await orderStatus(orderId!)).toBe('refunded');
  });

  it('will not refund a fulfilled order', async () => {
    const { vendorId, orderId } = await seed({ orderStatus: 'fulfilled' });
    expect(await markOrderRefunded(orderId!, vendorId)).toBeNull();
    expect(await orderStatus(orderId!)).toBe('fulfilled');
  });

  it('is vendor-scoped', async () => {
    const { orderId } = await seed({ orderStatus: 'paid' });
    const { vendorId: otherVendor } = await createVendor();
    expect(await markOrderRefunded(orderId!, otherVendor)).toBeNull();
    expect(await orderStatus(orderId!)).toBe('paid');
  });
});
