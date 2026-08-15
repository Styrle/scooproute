import { describe, expect, it } from 'vitest';
import {
  priceOrderCents,
  summariseSales,
  type SalesRow,
} from '../../packages/db/src/queries/sales-rollup';

function row(overrides: Partial<SalesRow> = {}): SalesRow {
  return {
    orderId: 'o1',
    createdAt: '2026-06-29T00:00:00.000Z',
    flavorNote: 'vanilla',
    quantity: 1,
    amountCents: 300,
    currency: 'gbp',
    status: 'paid',
    ...overrides,
  };
}

describe('priceOrderCents', () => {
  it('is quantity × in-stock menu average', () => {
    expect(priceOrderCents(3, 250)).toBe(750);
    expect(priceOrderCents(1, 399)).toBe(399);
  });

  it('rounds to the nearest pence', () => {
    expect(priceOrderCents(3, 333)).toBe(999); // 999.0
    expect(priceOrderCents(2, 333.5)).toBe(667); // 667.0
    expect(priceOrderCents(1, 0.5)).toBe(1); // .5 rounds up
    expect(priceOrderCents(1, 0.4)).toBe(0);
  });
});

describe('summariseSales', () => {
  it('counts paid + fulfilled toward takings but excludes refunded', () => {
    const rows = [
      row({ orderId: 'a', status: 'paid', amountCents: 300 }),
      row({ orderId: 'b', status: 'fulfilled', amountCents: 500 }),
      row({ orderId: 'c', status: 'refunded', amountCents: 400 }),
    ];
    const { totalCents, count } = summariseSales(rows);
    expect(totalCents).toBe(800); // 300 + 500, refund excluded
    expect(count).toBe(2);
  });

  it('still lists the refunded order in the source rows (caller passes them through)', () => {
    // summariseSales itself only rolls up; the route returns the rows verbatim.
    // Here we assert a refunded-only flavour produces no earning rollup entry.
    const { byFlavour, totalCents, count } = summariseSales([
      row({ flavorNote: 'mint', status: 'refunded', amountCents: 600 }),
    ]);
    expect(totalCents).toBe(0);
    expect(count).toBe(0);
    expect(byFlavour).toHaveLength(0);
  });

  it('groups null / blank flavours under "Unspecified"', () => {
    const rows = [
      row({ flavorNote: null, amountCents: 200 }),
      row({ flavorNote: '   ', amountCents: 300 }),
    ];
    const { byFlavour } = summariseSales(rows);
    expect(byFlavour).toHaveLength(1);
    expect(byFlavour[0]?.flavorNote).toBe('Unspecified');
    expect(byFlavour[0]?.cents).toBe(500);
    expect(byFlavour[0]?.scoops).toBe(2);
    expect(byFlavour[0]?.count).toBe(2);
  });

  it('trims flavour notes when grouping', () => {
    const { byFlavour } = summariseSales([
      row({ flavorNote: 'vanilla', amountCents: 100 }),
      row({ flavorNote: '  vanilla  ', amountCents: 100 }),
    ]);
    expect(byFlavour).toHaveLength(1);
    expect(byFlavour[0]?.flavorNote).toBe('vanilla');
    expect(byFlavour[0]?.count).toBe(2);
  });

  it('sorts the per-flavour breakdown by takings, high to low', () => {
    const rows = [
      row({ flavorNote: 'small', amountCents: 100 }),
      row({ flavorNote: 'big', amountCents: 900 }),
      row({ flavorNote: 'mid', amountCents: 500 }),
    ];
    const { byFlavour } = summariseSales(rows);
    expect(byFlavour.map((f) => f.flavorNote)).toEqual(['big', 'mid', 'small']);
  });

  it('aggregates scoops and cents per flavour across orders', () => {
    const rows = [
      row({ flavorNote: 'choc', quantity: 2, amountCents: 600 }),
      row({ flavorNote: 'choc', quantity: 3, amountCents: 900 }),
    ];
    const { byFlavour } = summariseSales(rows);
    expect(byFlavour).toHaveLength(1);
    expect(byFlavour[0]).toMatchObject({ flavorNote: 'choc', count: 2, scoops: 5, cents: 1500 });
  });

  it('returns an empty rollup for no rows', () => {
    expect(summariseSales([])).toEqual({ byFlavour: [], totalCents: 0, count: 0 });
  });
});
