/**
 * Pure sales-pricing helpers, with no DB client import so they can be unit
 * tested in isolation (the live SQL paths are covered by the integration suite).
 * `orders.ts` builds rows from Postgres, then defers the money math here.
 */
import type { Order } from '../schema/orders';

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

export interface SalesRollup {
  byFlavour: FlavourTotal[];
  totalCents: number;
  count: number;
}

/**
 * Per-order amount in minor units: quantity × the vendor's in-stock menu
 * average, rounded to the nearest pence. Mirrors the `round(quantity * avg)::int`
 * the payable/order SQL computes (kept in sync with `listPayableForCustomer`).
 */
export function priceOrderCents(quantity: number, avgCents: number): number {
  return Math.round(quantity * avgCents);
}

/**
 * Roll up sales rows into a per-flavour breakdown plus money totals (t46). Only
 * paid/fulfilled orders earn toward `totalCents`/`count` and the per-flavour
 * tallies — refunded rows are still present in the source `rows` but excluded
 * from takings. A null/blank flavour note groups under "Unspecified". Flavours
 * with no earning orders are dropped; the rest sort by takings, high to low.
 */
export function summariseSales(rows: SalesRow[]): SalesRollup {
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

  return { byFlavour, totalCents, count };
}
