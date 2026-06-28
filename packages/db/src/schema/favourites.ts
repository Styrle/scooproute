import { pgTable, text, uuid, timestamp, index, unique } from 'drizzle-orm/pg-core';
import { users } from './users';
import { favouriteKind } from './enums';

/**
 * A customer's saved favourites for quick re-request (t21). One generic table
 * for both kinds: a `flavour` favourite stores the flavour name in `value`; a
 * `vendor` favourite stores the vendor profile id. Vendor ids aren't a hard FK
 * (so removing a vendor can't orphan-cascade a customer's list) — the read path
 * joins and simply omits any that no longer exist. Unique per
 * (customer, kind, value) so saving is idempotent.
 */
export const favourites = pgTable(
  'favourites',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: favouriteKind('kind').notNull(),
    value: text('value').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    customerIdx: index('favourites_customer_idx').on(t.customerId),
    uniq: unique('favourites_customer_kind_value_uniq').on(t.customerId, t.kind, t.value),
  }),
);

export type Favourite = typeof favourites.$inferSelect;
export type NewFavourite = typeof favourites.$inferInsert;
