import { pgTable, text, uuid, integer, timestamp, index } from 'drizzle-orm/pg-core';
import { users } from './users';
import { vendorProfiles } from './vendors';
import { scoopRequests } from './requests';
import { orderStatus } from './enums';

/**
 * A paid order for a matched demand request (t43/t44). One order per request
 * (the `requestId` is unique), created when the customer starts checkout for a
 * `matched` request. `amountCents` is the price in minor units (quantity ×
 * the vendor's menu price). Stripe ids let the webhook resolve the session back
 * to the order; `status` follows the order lifecycle.
 */
export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    requestId: uuid('request_id')
      .notNull()
      .unique()
      .references(() => scoopRequests.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => vendorProfiles.id, { onDelete: 'cascade' }),
    amountCents: integer('amount_cents').notNull(),
    currency: text('currency').notNull().default('gbp'),
    status: orderStatus('status').notNull().default('pending'),
    stripeSessionId: text('stripe_session_id'),
    stripePaymentIntentId: text('stripe_payment_intent_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    customerIdx: index('orders_customer_idx').on(t.customerId),
    vendorIdx: index('orders_vendor_idx').on(t.vendorId),
    sessionIdx: index('orders_session_idx').on(t.stripeSessionId),
  }),
);

export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;
