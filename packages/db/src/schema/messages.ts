import { pgTable, text, uuid, timestamp, index } from 'drizzle-orm/pg-core';
import { users } from './users';
import { vendorProfiles } from './vendors';
import { messageSender } from './enums';

/**
 * A lightweight in-app message between a customer and a vendor (t39). A
 * conversation is identified by the `(customerId, vendorId)` pair; `sender` says
 * which side wrote it. Messages persist here for history and are also published
 * live over the conversation's realtime channel. `readAt` drives the unread
 * badge — set when the *other* party opens the thread.
 */
export const messages = pgTable(
  'messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => vendorProfiles.id, { onDelete: 'cascade' }),
    sender: messageSender('sender').notNull(),
    body: text('body').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    threadIdx: index('messages_thread_idx').on(t.customerId, t.vendorId, t.createdAt),
    vendorIdx: index('messages_vendor_idx').on(t.vendorId),
  }),
);

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
