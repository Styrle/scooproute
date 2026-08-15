import { describe, expect, it } from 'vitest';
import { getDemandClusters, getVendorAveragePriceCents } from '@scooproute/db';
import { createMenuItem, createRequest, createUser, createVendor } from './helpers';

// Two coordinates ~40 m apart that snap to the SAME 0.002° grid cell, plus one
// far away that snaps to a different cell.
const CELL_A1 = { lng: -0.1, lat: 51.5 };
const CELL_A2 = { lng: -0.1004, lat: 51.5004 };
const CELL_B = { lng: -0.2, lat: 51.6 };

describe('getDemandClusters (ST_SnapToGrid, t18)', () => {
  it('groups nearby live pins into one zone and sums quantity', async () => {
    const customerId = await createUser({ role: 'customer' });
    await createRequest({ customerId, ...CELL_A1, quantity: 2 });
    await createRequest({ customerId, ...CELL_A2, quantity: 3 });

    const clusters = await getDemandClusters();
    expect(clusters).toHaveLength(1);
    expect(clusters[0]?.count).toBe(2);
    expect(clusters[0]?.quantity).toBe(5);
    // Centroid sits between the two pins.
    expect(clusters[0]?.center.lng).toBeCloseTo((CELL_A1.lng + CELL_A2.lng) / 2, 4);
  });

  it('honours the min=2 threshold (a lone pin is not a zone)', async () => {
    const customerId = await createUser({ role: 'customer' });
    await createRequest({ customerId, ...CELL_A1 });

    expect(await getDemandClusters()).toHaveLength(0);
    // …but it surfaces when the threshold is lowered.
    expect(await getDemandClusters({ minCount: 1 })).toHaveLength(1);
  });

  it('keeps distinct cells separate', async () => {
    const customerId = await createUser({ role: 'customer' });
    await createRequest({ customerId, ...CELL_A1 });
    await createRequest({ customerId, ...CELL_A2 });
    await createRequest({ customerId, ...CELL_B });

    const clusters = await getDemandClusters({ minCount: 1 });
    expect(clusters).toHaveLength(2);
  });

  it('excludes expired, cancelled, fulfilled and matched requests', async () => {
    const customerId = await createUser({ role: 'customer' });
    const { vendorId } = await createVendor();
    // Two live pins → the zone.
    await createRequest({ customerId, ...CELL_A1, quantity: 1 });
    await createRequest({ customerId, ...CELL_A2, quantity: 1 });
    // Same cell, but none of these should count.
    await createRequest({
      customerId,
      ...CELL_A1,
      status: 'requested',
      expiresAt: new Date('2000-01-01T00:00:00.000Z'),
    });
    await createRequest({ customerId, ...CELL_A1, status: 'cancelled' });
    await createRequest({ customerId, ...CELL_A1, status: 'fulfilled' });
    await createRequest({
      customerId,
      ...CELL_A1,
      status: 'matched',
      matchedVendorId: vendorId,
    });

    const clusters = await getDemandClusters({ minCount: 1 });
    expect(clusters).toHaveLength(1);
    expect(clusters[0]?.count).toBe(2);
  });
});

describe('getVendorAveragePriceCents (t29 basis)', () => {
  it('averages in-stock prices and rounds, ignoring out-of-stock items', async () => {
    const { vendorId } = await createVendor();
    await createMenuItem({ vendorId, priceCents: 200 });
    await createMenuItem({ vendorId, priceCents: 350 });
    await createMenuItem({ vendorId, priceCents: 9999, inStock: false });
    expect(await getVendorAveragePriceCents(vendorId)).toBe(275); // round((200+350)/2)
  });

  it('returns null when the vendor has no priced in-stock items', async () => {
    const { vendorId } = await createVendor();
    await createMenuItem({ vendorId, priceCents: 500, inStock: false });
    expect(await getVendorAveragePriceCents(vendorId)).toBeNull();
  });
});
