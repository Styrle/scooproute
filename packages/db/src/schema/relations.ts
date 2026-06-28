import { relations } from 'drizzle-orm';
import { users } from './users';
import { vendorProfiles } from './vendors';
import { menuItems } from './menu';
import { scoopRequests } from './requests';

export const usersRelations = relations(users, ({ one, many }) => ({
  vendorProfile: one(vendorProfiles, {
    fields: [users.id],
    references: [vendorProfiles.userId],
  }),
  requests: many(scoopRequests),
}));

export const vendorProfilesRelations = relations(vendorProfiles, ({ one, many }) => ({
  user: one(users, { fields: [vendorProfiles.userId], references: [users.id] }),
  menuItems: many(menuItems),
  matchedRequests: many(scoopRequests),
}));

export const menuItemsRelations = relations(menuItems, ({ one }) => ({
  vendor: one(vendorProfiles, {
    fields: [menuItems.vendorId],
    references: [vendorProfiles.id],
  }),
}));

export const scoopRequestsRelations = relations(scoopRequests, ({ one }) => ({
  customer: one(users, { fields: [scoopRequests.customerId], references: [users.id] }),
  matchedVendor: one(vendorProfiles, {
    fields: [scoopRequests.matchedVendorId],
    references: [vendorProfiles.id],
  }),
}));
