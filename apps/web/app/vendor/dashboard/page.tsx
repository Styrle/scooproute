import { Card, CardTitle, CardDescription, MeltingScoopBar } from '@scooproute/ui';
import { getDemandSummary, getDemandClusters, type DemandCluster, type DemandSummary } from '@scooproute/db';
import { StatTile } from '@/components/vendor/StatTile';
import { ZonesByVolume } from '@/components/vendor/ZonesByVolume';
import { isDemoMode } from '@/lib/demo/mode';
import { demoDemandClusters, demoDemandSummary } from '@/lib/demo/fixtures';

// Live snapshot — re-queried each load. The Phase 3 realtime feed (t33–t37)
// will push the same shapes without changing this page.
export const dynamic = 'force-dynamic';

const EMPTY_SUMMARY: DemandSummary = {
  liveRequests: 0,
  scoopsRequested: 0,
  activeZones: 0,
  activeRoutes: 0,
};

async function loadDashboard(): Promise<{
  summary: DemandSummary;
  zones: DemandCluster[];
  dbError: boolean;
}> {
  if (isDemoMode()) {
    return { summary: demoDemandSummary(), zones: demoDemandClusters(), dbError: false };
  }
  try {
    const [summary, zones] = await Promise.all([
      getDemandSummary(),
      getDemandClusters({ minCount: 1, limit: 20 }),
    ]);
    return { summary, zones, dbError: false };
  } catch {
    // DB unreachable in dev — render the shell with zeros and a hint.
    return { summary: EMPTY_SUMMARY, zones: [], dbError: true };
  }
}

export default async function VendorDashboardPage() {
  const { summary, zones, dbError } = await loadDashboard();

  return (
    <div className="flex flex-col gap-md p-margin-mobile md:p-margin-desktop">
      <header>
        <h1 className="font-heading text-headline-lg text-on-background">Dashboard</h1>
        <p className="mt-1 text-body-md text-on-surface-variant">
          Live demand across your area · /vendor/dashboard
        </p>
      </header>

      {dbError && (
        <Card accent="cherry">
          <CardTitle>No live data</CardTitle>
          <CardDescription>
            Couldn’t reach the database. Set <code>DATABASE_URL</code> and run{' '}
            <code>npm run db:migrate &amp;&amp; npm run db:seed</code> to see real demand.
          </CardDescription>
        </Card>
      )}

      {/* t25 — Top Demand */}
      <section className="grid grid-cols-2 gap-md lg:grid-cols-4">
        <StatTile
          label="Live requests"
          value={summary.liveRequests}
          hint="People wanting ice cream now"
          accent="strawberry"
        />
        <StatTile
          label="Scoops requested"
          value={summary.scoopsRequested}
          hint="Across all live pins"
        />
        <StatTile
          label="Active zones"
          value={summary.activeZones}
          hint="Clusters of demand"
          accent="mint"
        />
        <StatTile
          label="Active routes"
          value={summary.activeRoutes}
          hint="Vendors en route (from t30)"
        />
      </section>

      {/* t26 — Zones by volume */}
      <ZonesByVolume zones={zones} />

      <Card>
        <CardTitle>Today&apos;s goal</CardTitle>
        <CardDescription className="mb-md">
          The “melting scoop” shift goal (full version in Phase 4 / 5).
        </CardDescription>
        <MeltingScoopBar value={62} label="Scoops sold" />
      </Card>
    </div>
  );
}
