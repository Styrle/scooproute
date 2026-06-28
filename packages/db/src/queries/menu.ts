import { eq, asc } from 'drizzle-orm';
import { db } from '../client';
import { menuItems, type MenuItem } from '../schema';

/** A vendor's menu, oldest first (t32). */
export async function getMenuItems(vendorId: string): Promise<MenuItem[]> {
  return db
    .select()
    .from(menuItems)
    .where(eq(menuItems.vendorId, vendorId))
    .orderBy(asc(menuItems.createdAt));
}
