import { and, eq, sql } from 'drizzle-orm';
import { db } from '../client';
import { favourites } from '../schema/favourites';

export type FavouriteKind = 'flavour' | 'vendor';

export interface FavouriteVendor {
  id: string;
  truckName: string;
  isOnline: boolean;
}

export interface Favourites {
  flavours: string[];
  vendors: FavouriteVendor[];
}

/**
 * A customer's favourites, ready for the UI: flavour names, plus favourited
 * vendors resolved to their current truck name + online state (joined live, so
 * a removed vendor simply drops out of the list).
 */
export async function listFavourites(customerId: string): Promise<Favourites> {
  const flavourRows = await db
    .select({ value: favourites.value })
    .from(favourites)
    .where(and(eq(favourites.customerId, customerId), eq(favourites.kind, 'flavour')))
    .orderBy(favourites.createdAt);

  const vendorRes = await db.execute(sql`
    SELECT v.id, v.truck_name, v.is_online
    FROM favourites f
    JOIN vendor_profiles v ON v.id = f.value::uuid
    WHERE f.customer_id = ${customerId} AND f.kind = 'vendor'
    ORDER BY f.created_at
  `);
  const vendors = Array.from(
    vendorRes as unknown as Iterable<{ id: string; truck_name: string; is_online: boolean }>,
  ).map((r) => ({ id: r.id, truckName: r.truck_name, isOnline: r.is_online }));

  return { flavours: flavourRows.map((r) => r.value), vendors };
}

/** Save a favourite; idempotent thanks to the unique constraint. */
export async function addFavourite(
  customerId: string,
  kind: FavouriteKind,
  value: string,
): Promise<void> {
  await db.insert(favourites).values({ customerId, kind, value }).onConflictDoNothing();
}

/** Remove a favourite. */
export async function removeFavourite(
  customerId: string,
  kind: FavouriteKind,
  value: string,
): Promise<void> {
  await db
    .delete(favourites)
    .where(
      and(
        eq(favourites.customerId, customerId),
        eq(favourites.kind, kind),
        eq(favourites.value, value),
      ),
    );
}
