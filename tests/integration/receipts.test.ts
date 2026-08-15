import { describe, expect, it } from 'vitest';
import { createReview, getCustomerReceipts, getReceiptBySessionForCustomer } from '@scooproute/db';
import { createOrderRaw, createRequest, createUser, createVendor } from './helpers';

async function seedReceipt(opts: {
  customerId: string;
  vendorId: string;
  status: 'pending' | 'paid' | 'fulfilled' | 'cancelled' | 'refunded';
  sessionId?: string;
  flavorNote?: string;
}) {
  const requestId = await createRequest({
    customerId: opts.customerId,
    lng: -0.1,
    lat: 51.5,
    flavorNote: opts.flavorNote ?? 'vanilla',
    status: 'fulfilled',
    matchedVendorId: opts.vendorId,
  });
  return createOrderRaw({
    requestId,
    customerId: opts.customerId,
    vendorId: opts.vendorId,
    amountCents: 500,
    status: opts.status,
    stripeSessionId: opts.sessionId ?? null,
  });
}

describe('customer receipts (t47/t49)', () => {
  it('lists paid/fulfilled/refunded orders and carries reviewable/rating from the reviews join', async () => {
    const customerId = await createUser({ role: 'customer' });
    const { vendorId } = await createVendor({ truckName: 'Receipt Truck' });

    const fulfilledUnrated = await seedReceipt({ customerId, vendorId, status: 'fulfilled' });
    const fulfilledRated = await seedReceipt({ customerId, vendorId, status: 'fulfilled' });
    const paid = await seedReceipt({ customerId, vendorId, status: 'paid' });
    // Excluded — not a durable receipt.
    await seedReceipt({ customerId, vendorId, status: 'pending' });

    await createReview({ orderId: fulfilledRated, customerId, rating: 4 });

    const receipts = await getCustomerReceipts(customerId);
    const byId = Object.fromEntries(receipts.map((r) => [r.orderId, r]));

    expect(receipts).toHaveLength(3);
    expect(byId[fulfilledUnrated]).toMatchObject({ reviewable: true, rating: null });
    expect(byId[fulfilledRated]).toMatchObject({ reviewable: false, rating: 4 });
    expect(byId[paid]).toMatchObject({ reviewable: false, rating: null });
    expect(byId[fulfilledUnrated]?.truckName).toBe('Receipt Truck');
  });

  it('resolves a single receipt by Stripe session, scoped to the customer', async () => {
    const customerId = await createUser({ role: 'customer' });
    const { vendorId } = await createVendor();
    const orderId = await seedReceipt({
      customerId,
      vendorId,
      status: 'paid',
      sessionId: 'sess_receipt',
    });

    expect((await getReceiptBySessionForCustomer('sess_receipt', customerId))?.orderId).toBe(orderId);

    const stranger = await createUser({ role: 'customer' });
    expect(await getReceiptBySessionForCustomer('sess_receipt', stranger)).toBeNull();
  });
});
