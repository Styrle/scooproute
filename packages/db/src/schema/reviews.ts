import { pgTable, uuid, integer, text, timestamp, index, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './users';
import { vendorProfiles } from './vendors';
import { orders } from './orders';

/**
 * A customer's star rating + optional note for a fulfilled order (t49). One
 * review per order (the `orderId` is unique), so a van is rated once per scoop
 * served. `rating` is 1–5 (enforced by a CHECK); reviews feed the vendor's
 * reputation summary shown on their profile.
 */
export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .unique()
      .references(() => orders.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => vendorProfiles.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    comment: text('comment'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    vendorIdx: index('reviews_vendor_idx').on(t.vendorId),
    ratingRange: check('reviews_rating_range', sql`${t.rating} BETWEEN 1 AND 5`),
  }),
);

export type Review = typeof reviews.$inferSelect;
export type NewReview = typeof reviews.$inferInsert;
