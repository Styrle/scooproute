import { pgTable, text, uuid, boolean, timestamp, index } from 'drizzle-orm/pg-core';
import { users } from './users';
import { geographyPoint } from '../types/geography';

/** A vendor's truck profile, presence and current location (t24, t31, t34). */
export const vendorProfiles = pgTable(
  'vendor_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    truckName: text('truck_name').notNull(),
    businessId: text('business_id'),
    photoUrl: text('photo_url'),
    contactPhone: text('contact_phone'),
    isOnline: boolean('is_online').notNull().default(false),
    // Current van position; null until the vendor goes online.
    location: geographyPoint('location'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    locationIdx: index('vendor_profiles_location_idx').using('gist', t.location),
  }),
);

export type VendorProfile = typeof vendorProfiles.$inferSelect;
export type NewVendorProfile = typeof vendorProfiles.$inferInsert;
