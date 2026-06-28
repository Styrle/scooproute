import { pgTable, text, uuid, integer, timestamp, index } from 'drizzle-orm/pg-core';
import { users } from './users';
import { vendorProfiles } from './vendors';
import { requestStatus } from './enums';
import { geographyPoint } from '../types/geography';

/**
 * A "request a scoop" demand pin. Per the settled product model this is a demand
 * *signal* (location + intent), not a priced order — ordering happens at the
 * window. `quantity` + the vendor's average price drive per-zone revenue
 * estimates (t29); `flavorNote` captures soft intent from the request flow (t16).
 */
export const scoopRequests = pgTable(
  'scoop_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    location: geographyPoint('location').notNull(),
    quantity: integer('quantity').notNull().default(1),
    flavorNote: text('flavor_note'),
    status: requestStatus('status').notNull().default('requested'),
    matchedVendorId: uuid('matched_vendor_id').references(() => vendorProfiles.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => ({
    locationIdx: index('scoop_requests_location_idx').using('gist', t.location),
    statusIdx: index('scoop_requests_status_idx').on(t.status),
  }),
);

export type ScoopRequest = typeof scoopRequests.$inferSelect;
export type NewScoopRequest = typeof scoopRequests.$inferInsert;
