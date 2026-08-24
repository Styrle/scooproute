import { Card, CardTitle, CardDescription, MeltingScoopBar } from '@scooproute/ui';
import { getVendorEarnings, type VendorEarnings } from '@scooproute/db';
import { requireRole } from '@/lib/auth';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { StatTile } from '@/components/vendor/StatTile';
import { isDemoMode } from '@/lib/demo/mode';
import { demoEarnings } from '@/lib/demo/fixtures';

export const dynamic = 'force-dynamic';

function gbp(cents: number): string {
  return `£${(cents / 100).toFixed(2)}`;
}

const ZERO: VendorEarnings = {
  today: { cents: 0, count: 0 },
  yesterday: { cents: 0, count: 0 },
  goalCents: 15000,
};

export default async function VendorEarningsPage() {
  const user = await requireRole('vendor');

  let earnings = ZERO;
  let dbError = false;
  let noProfile = false;
  if (isDemoMode()) {
    earnings = demoEarnings();
  } else if (user.email) {
    try {
      const ctx = await getVendorContextByEmail(user.email);
      if (ctx?.profile) earnings = await getVendorEarnings(ctx.profile.id);
      else noProfile = true;
    } catch {
      dbError = true;
    }
  }

  const { today, yesterday, goalCents } = earnings;
  const goalPct = goalCents > 0 ? (today.cents / goalCents) * 100 : 0;
  const deltaCents = today.cents - yesterday.cents;
  const deltaLabel =
    yesterday.cents === 0
      ? today.cents > 0
        ? 'First sales of the day'
        : 'No sales yet'
      : `${deltaCents >= 0 ? '+' : '−'}${gbp(Math.abs(deltaCents))} vs yesterday`;

  return (
    <div className="flex flex-col gap-md p-margin-mobile md:p-margin-desktop">
      <header>
        <h1 className="font-heading text-headline-lg text-on-background">Earnings</h1>
        <p className="mt-1 text-body-md text-on-surface-variant">
          Paid orders today vs yesterday · /vendor/earnings
        </p>
      </header>

      {dbError && (
        <Card accent="cherry">
          <CardTitle>No live data</CardTitle>
          <CardDescription>
            Couldn’t reach the database. Set <code>DATABASE_URL</code> to load earnings.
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
        <StatTile label="Earned today" value={gbp(today.cents)} hint={deltaLabel} accent="mint" />
        <StatTile
          label="Orders today"
          value={today.count}
          hint={`${yesterday.count} yesterday`}
          accent="strawberry"
        />
        <StatTile label="Yesterday" value={gbp(yesterday.cents)} hint={`${yesterday.count} orders`} />
      </section>

      <Card>
        <CardTitle>Daily goal</CardTitle>
        <CardDescription className="mb-md">
          {gbp(today.cents)} of {gbp(goalCents)} — {gbp(Math.max(0, goalCents - today.cents))} to go.
        </CardDescription>
        <MeltingScoopBar value={goalPct} label="Today’s earnings" />
      </Card>
    </div>
  );
}
