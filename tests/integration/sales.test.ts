import { describe, expect, it } from 'vitest';
import { getVendorSalesReport } from '@scooproute/db';
import { createOrderRaw, createRequest, createUser, createVendor } from './helpers';

async function order(opts: {
  vendorId: string;
  status: 'pending' | 'paid' | 'fulfilled' | 'cancelled' | 'refunded';
  flavorNote: string | null;
  quantity: number;
  amountCents: number;
  createdAt?: Date;
}) {
  const customerId = await createUser({ role: 'customer' });
  const requestId = await createRequest({
    customerId,
    lng: -0.1,
    lat: 51.5,
    quantity: opts.quantity,
    flavorNote: opts.flavorNote,
    status: 'fulfilled',
    matchedVendorId: opts.vendorId,
  });
  return createOrderRaw({
    requestId,
    customerId,
    vendorId: opts.vendorId,
    amountCents: opts.amountCents,
    status: opts.status,
    createdAt: opts.createdAt,
  });
}

describe('getVendorSalesReport (t46)', () => {
  it('counts only paid+fulfilled toward takings, lists refunds, and rolls up flavours', async () => {
    const { vendorId } = await createVendor();
    await order({ vendorId, status: 'paid', flavorNote: 'vanilla', quantity: 2, amountCents: 600 });
    await order({ vendorId, status: 'fulfilled', flavorNote: 'vanilla', quantity: 1, amountCents: 300 });
    await order({ vendorId, status: 'refunded', flavorNote: 'mint', quantity: 1, amountCents: 400 });
    await order({ vendorId, status: 'paid', flavorNote: null, quantity: 1, amountCents: 200 });
    // Excluded from the report entirely:
    await order({ vendorId, status: 'pending', flavorNote: 'x', quantity: 1, amountCents: 999 });
    await order({ vendorId, status: 'cancelled', flavorNote: 'y', quantity: 1, amountCents: 999 });

    const report = await getVendorSalesReport(vendorId);

    // Takings exclude the £4 refund; pending/cancelled never appear.
    expect(report.totalCents).toBe(1100);
    expect(report.count).toBe(3);

    // The refunded order is still listed in the rows (4 = paid + fulfilled + refunded + paid).
    expect(report.rows).toHaveLength(4);
    expect(report.rows.some((r) => r.status === 'refunded' && r.amountCents === 400)).toBe(true);

    // Flavour rollup: vanilla earns 900 (2 orders, 3 scoops); the null note groups as
    // "Unspecified" (200); mint is refund-only so it drops out. Sorted by takings desc.
    expect(report.byFlavour.map((f) => [f.flavorNote, f.cents, f.scoops, f.count])).toEqual([
      ['vanilla', 900, 3, 2],
      ['Unspecified', 200, 1, 1],
    ]);
  });

  it('honours from/to bounds (inclusive from, exclusive to)', async () => {
    const { vendorId } = await createVendor();
    await order({
      vendorId,
      status: 'paid',
      flavorNote: 'old',
      quantity: 1,
      amountCents: 100,
      createdAt: new Date('2026-06-01T12:00:00.000Z'),
    });
    await order({
      vendorId,
      status: 'paid',
      flavorNote: 'mid',
      quantity: 1,
      amountCents: 200,
      createdAt: new Date('2026-06-15T12:00:00.000Z'),
    });
    await order({
      vendorId,
      status: 'paid',
      flavorNote: 'new',
      quantity: 1,
      amountCents: 300,
      createdAt: new Date('2026-06-30T12:00:00.000Z'),
    });

    const windowed = await getVendorSalesReport(vendorId, {
      from: new Date('2026-06-10T00:00:00.000Z'),
      to: new Date('2026-06-20T00:00:00.000Z'),
    });
    expect(windowed.count).toBe(1);
    expect(windowed.totalCents).toBe(200);
    expect(windowed.rows.map((r) => r.flavorNote)).toEqual(['mid']);
  });

  it('returns an empty report for a vendor with no orders', async () => {
    const { vendorId } = await createVendor();
    expect(await getVendorSalesReport(vendorId)).toEqual({
      rows: [],
      byFlavour: [],
      totalCents: 0,
      count: 0,
    });
  });
});
