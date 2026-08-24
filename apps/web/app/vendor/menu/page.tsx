import { Card, CardTitle, CardDescription } from '@scooproute/ui';
import { getSession } from '@/lib/auth';
import { getMenuItems } from '@scooproute/db';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { MenuManager, type MenuItemView } from '@/components/vendor/MenuManager';
import { isDemoMode } from '@/lib/demo/mode';
import { getDemoMenu } from '@/lib/demo/store';

export const dynamic = 'force-dynamic';

export default async function VendorMenuPage() {
  let items: MenuItemView[] = [];
  let hasProfile = false;
  let dbError = false;

  try {
    const session = await getSession();
    const ctx = session?.user?.email ? await getVendorContextByEmail(session.user.email) : null;
    if (ctx?.profile) {
      hasProfile = true;
      const rows = isDemoMode() ? getDemoMenu() : await getMenuItems(ctx.profile.id);
      items = rows.map((r) => ({
        id: r.id,
        name: r.name,
        priceCents: r.priceCents,
        inStock: r.inStock,
      }));
    }
  } catch {
    dbError = true;
  }

  return (
    <div className="flex flex-col gap-md p-margin-mobile md:p-margin-desktop">
      <header>
        <h1 className="font-heading text-headline-lg text-on-background">Menu</h1>
        <p className="mt-1 text-body-md text-on-surface-variant">
          Flavours, prices and stock. Prices feed the per-zone revenue estimate.
        </p>
      </header>

      {dbError && (
        <Card accent="cherry">
          <CardTitle>No live data</CardTitle>
          <CardDescription>
            Couldn’t reach the database. Set <code>DATABASE_URL</code> to manage your menu.
          </CardDescription>
        </Card>
      )}

      {!dbError && !hasProfile && (
        <Card accent="cherry">
          <CardTitle>No vendor profile</CardTitle>
          <CardDescription>
            Run <code>npm run db:seed</code> (or create a profile) to manage a menu.
          </CardDescription>
        </Card>
      )}

      {hasProfile && <MenuManager initialItems={items} />}
    </div>
  );
}
