import { Card, CardTitle, CardDescription, Button } from '@scooproute/ui';
import { getVendorSalesReport, type SalesReport, type SalesRow } from '@scooproute/db';
import { requireRole } from '@/lib/auth';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { StatTile } from '@/components/vendor/StatTile';
import { RefundOrder } from '@/components/vendor/RefundOrder';
import { isDemoMode } from '@/lib/demo/mode';
import { demoSalesReport } from '@/lib/demo/fixtures';

export const dynamic = 'force-dynamic';

function gbp(cents: number): string {
  return `£${(cents / 100).toFixed(2)}`;
}

function when(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const STATUS_LABEL: Record<SalesRow['status'], { label: string; cls: string }> = {
  pending: { label: 'Pending', cls: 'bg-tertiary-container text-on-tertiary-container' },
  paid: { label: 'Paid', cls: 'bg-secondary-container text-on-secondary-container' },
  fulfilled: { label: 'Served', cls: 'bg-error/10 text-error' },
  cancelled: { label: 'Cancelled', cls: 'bg-surface-container-high text-on-surface-variant' },
  refunded: { label: 'Refunded', cls: 'bg-surface-container-high text-on-surface-variant' },
};

const EMPTY: SalesReport = { rows: [], byFlavour: [], totalCents: 0, count: 0 };

export default async function VendorSalesPage() {
  const user = await requireRole('vendor');

  let report = EMPTY;
  let dbError = false;
  let noProfile = false;
  if (isDemoMode()) {
    report = demoSalesReport();
  } else if (user.email) {
    try {
      const ctx = await getVendorContextByEmail(user.email);
      if (ctx?.profile) report = await getVendorSalesReport(ctx.profile.id);
      else noProfile = true;
    } catch {
      dbError = true;
    }
  }

  const avgCents = report.count > 0 ? Math.round(report.totalCents / report.count) : 0;

  return (
    <div className="flex flex-col gap-md p-margin-mobile md:p-margin-desktop">
      <header className="flex flex-wrap items-start justify-between gap-sm">
        <div>
          <h1 className="font-heading text-headline-lg text-on-background">Sales</h1>
          <p className="mt-1 text-body-md text-on-surface-variant">
            Per-flavour breakdown and your order history · /vendor/sales
          </p>
        </div>
        {report.rows.length > 0 && (
          <a href="/api/vendor/sales/export" download>
            <Button size="sm" variant="outline">
              Download CSV
            </Button>
          </a>
        )}
      </header>

      {dbError && (
        <Card accent="cherry">
          <CardTitle>No live data</CardTitle>
          <CardDescription>
            Couldn’t reach the database. Set <code>DATABASE_URL</code> to load sales.
          </CardDescription>
        </Card>
      )}
      {noProfile && (
        <Card accent="cherry">
          <CardTitle>No vendor profile</CardTitle>
          <CardDescription>Create a profile to start taking paid orders.</CardDescription>
        </Card>
      )}

      <section className="grid grid-cols-2 gap-md lg:grid-cols-3">
        <StatTile label="Total takings" value={gbp(report.totalCents)} accent="mint" />
        <StatTile label="Orders" value={report.count} accent="strawberry" />
        <StatTile label="Avg order" value={gbp(avgCents)} />
      </section>

      <Card>
        <CardTitle>By flavour</CardTitle>
        <CardDescription className="mb-md">
          Paid and served orders grouped by the flavour the customer noted.
        </CardDescription>
        {report.byFlavour.length === 0 ? (
          <p className="text-body-md text-on-surface-variant">No sales yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-outline-variant/40">
            {report.byFlavour.map((f) => (
              <li key={f.flavorNote} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-heading text-body-md font-semibold text-on-surface">
                    {f.flavorNote}
                  </p>
                  <p className="text-label-sm text-on-surface-variant">
                    {f.count} {f.count === 1 ? 'order' : 'orders'} · {f.scoops}{' '}
                    {f.scoops === 1 ? 'scoop' : 'scoops'}
                  </p>
                </div>
                <span className="shrink-0 font-heading text-body-md font-semibold text-on-surface">
                  {gbp(f.cents)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle>Recent orders</CardTitle>
        <CardDescription className="mb-md">
          Paid orders can be refunded in full; refunds drop out of your takings.
        </CardDescription>
        {report.rows.length === 0 ? (
          <p className="text-body-md text-on-surface-variant">No orders yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-outline-variant/40">
            {report.rows.map((r) => {
              const s = STATUS_LABEL[r.status];
              return (
                <li key={r.orderId} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-md text-on-surface">
                      {r.flavorNote ?? `${r.quantity} ${r.quantity === 1 ? 'scoop' : 'scoops'}`}
                    </p>
                    <p className="text-label-sm text-on-surface-variant">{when(r.createdAt)}</p>
                  </div>
                  <span className="shrink-0 font-heading text-body-md font-semibold text-on-surface">
                    {gbp(r.amountCents)}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-label-sm font-semibold ${s.cls}`}
                  >
                    {s.label}
                  </span>
                  {r.status === 'paid' && <RefundOrder orderId={r.orderId} />}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
