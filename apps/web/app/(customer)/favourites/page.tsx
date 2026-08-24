import { requireRole } from '@/lib/auth';
import { getUserIdByEmail } from '@/lib/users';
import { listFavourites, type Favourites } from '@scooproute/db';
import { FavouritesManager } from '@/components/customer/FavouritesManager';
import { EmptyState } from '@/components/EmptyState';
import { isDemoMode } from '@/lib/demo/mode';
import { getDemoFavourites } from '@/lib/demo/store';

export const dynamic = 'force-dynamic';

export default async function FavouritesPage() {
  const user = await requireRole('customer');

  let favourites: Favourites = { flavours: [], vendors: [] };
  let dbError = false;
  if (isDemoMode()) {
    favourites = getDemoFavourites();
  } else if (user.email) {
    try {
      const customerId = await getUserIdByEmail(user.email);
      if (customerId) favourites = await listFavourites(customerId);
    } catch {
      dbError = true;
    }
  }

  return (
    <main className="flex flex-col gap-md px-margin-mobile py-md">
      <h1 className="font-heading text-headline-lg-mobile text-on-background">Favourites</h1>
      {dbError ? (
        <EmptyState
          tone="error"
          emoji="🌧️"
          title="Couldn’t load your favourites"
          description="We couldn’t reach the server just now. Try again in a moment."
        />
      ) : (
        <FavouritesManager
          initialFlavours={favourites.flavours}
          initialVendors={favourites.vendors}
        />
      )}
    </main>
  );
}
