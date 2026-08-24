import Link from 'next/link';
import { Card, CardTitle, CardDescription } from '@scooproute/ui';
import {
  getZoneDetail,
  getVendorAveragePriceCents,
  type ZoneDetail,
} from '@scooproute/db';
import { getSession } from '@/lib/auth';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { StatTile } from '@/components/vendor/StatTile';
import { DemandTrendChart } from '@/components/vendor/DemandTrendChart';
import { AcceptRouteButton } from '@/components/vendor/AcceptRouteButton';
import { CompleteStopButton } from '@/components/vendor/CompleteStopButton';
import { isDemoMode } from '@/lib/demo/mode';
import { demoZoneDetail } from '@/lib/demo/fixtures';

export const dynamic = 'force-dynamic';

function formatAge(min: number): string {
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m waiting`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m waiting` : `${h}h waiting`;
}

// Prices are stored in minor units; the seed uses GBP pence.
function gbp(cents: number): string {
  return `£${(cents / 100).toFixed(2)}`;
}

function BackLink() {
  return (
    <Link
      href="/vendor/demand"
      className="inline-flex items-center gap-1.5 text-label-md text-on-surface-variant hover:text-on-surface"
    >
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none">
        <path d="m15 6-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Back to demand map
    </Link>
  );
}

export default async function ZoneDetailPage({
  searchParams,
}: {
  searchParams: Promise<{ lng?: string; lat?: string }>;
}) {
  const { lng: lngParam, lat: latParam } = await searchParams;
  const lng = Number(lngParam);
  const lat = Number(latParam);
  const valid = Number.isFinite(lng) && Number.isFinite(lat);

  let detail: ZoneDetail | null = null;
  let avgPriceCents: number | null = null;
  let dbError = false;

  if (isDemoMode() && valid) {
    // Synthesised around whichever cell the vendor tapped, so every zone opens.
    detail = demoZoneDetail({ lng, lat });
    avgPriceCents = 300;
  } else if (valid) {
    try {
      const session = await getSession();
      const ctx = session?.user?.email ? await getVendorContextByEmail(session.user.email) : null;
      const vendorId = ctx?.profile?.id;
      [detail, avgPriceCents] = await Promise.all([
        getZoneDetail({ lng, lat }, { vendorId }),
        vendorId ? getVendorAveragePriceCents(vendorId) : Promise.resolve(null),
      ]);
    } catch {
      dbError = true;
    }
  }

  const totalScoops = detail ? detail.scoopsWaiting + detail.reservedScoops : 0;
  const estimateCents = avgPriceCents != null ? totalScoops * avgPriceCents : null;

  return (
    <div className="flex flex-col gap-md p-margin-mobile md:p-margin-desktop">
      <div className="flex flex-col gap-2">
        <BackLink />
        <header>
          <h1 className="font-heading text-headline-lg text-on-background">Demand zone</h1>
          {valid && (
            <p className="mt-1 text-body-md text-on-surface-variant">
              Around {lat.toFixed(4)}, {lng.toFixed(4)}
            </p>
          )}
        </header>
      </div>

      {!valid && (
        <Card accent="cherry">
          <CardTitle>No zone selected</CardTitle>
          <CardDescription>
            Open this from a zone on the demand map or the ranked list.
          </CardDescription>
        </Card>
      )}

      {valid && dbError && (
        <Card accent="cherry">
          <CardTitle>No live data</CardTitle>
          <CardDescription>
            Couldn’t reach the database. Set <code>DATABASE_URL</code> to load this zone.
          </CardDescription>
        </Card>
      )}

      {detail && (
        <>
          {detail.reservedCount > 0 && (
            <Card accent="mint">
              <CardTitle>Reserved to you</CardTitle>
              <CardDescription>
                {detail.reservedCount} {detail.reservedCount === 1 ? 'stop' : 'stops'} (
                {detail.reservedScoops} {detail.reservedScoops === 1 ? 'scoop' : 'scoops'}) are held
                for your van in this zone.
              </CardDescription>
            </Card>
          )}

          <section className="grid grid-cols-2 gap-md lg:grid-cols-3">
            <StatTile label="People waiting" value={detail.waitingCount} accent="strawberry" />
            <StatTile label="Scoops requested" value={totalScoops} accent="mint" />
            <StatTile
              label="Estimated take"
              value={estimateCents != null ? gbp(estimateCents) : '—'}
              hint={
                estimateCents != null
                  ? `${totalScoops} scoops × ${gbp(avgPriceCents as number)} avg`
                  : 'Add menu prices to estimate (t32)'
              }
            />
          </section>

          <AcceptRouteButton lng={detail.center.lng} lat={detail.center.lat} openCount={detail.waitingCount} />

          <CompleteStopButton
            lng={detail.center.lng}
            lat={detail.center.lat}
            reservedCount={detail.reservedCount}
          />

          <Card>
            <CardTitle>Demand trend</CardTitle>
            <CardDescription className="mb-md">Requests per hour, last 6 hours.</CardDescription>
            <DemandTrendChart points={detail.trend} />
          </Card>

          <Card>
            <CardTitle>Requests waiting</CardTitle>
            <CardDescription className="mb-md">
              Live demand signals in this zone. Pricing happens at the window (pay-on-arrival).
            </CardDescription>

            {detail.requests.length === 0 ? (
              <p className="rounded-xl bg-surface-container-low px-4 py-6 text-center text-body-md text-on-surface-variant">
                {detail.reservedCount > 0
                  ? 'All open requests here are reserved to you.'
                  : 'No one waiting here right now.'}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {detail.requests.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center gap-3 rounded-xl bg-surface-container-low px-3 py-2.5"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 font-heading text-label-md font-bold text-primary">
                      {r.quantity}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body-md text-on-surface">
                        {r.flavorNote ?? `${r.quantity} ${r.quantity === 1 ? 'scoop' : 'scoops'}`}
                      </p>
                      <p className="text-label-sm text-on-surface-variant">{formatAge(r.ageMinutes)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
