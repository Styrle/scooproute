import { Card, CardTitle, CardDescription } from '@scooproute/ui';
import { getSession } from '@/lib/auth';
import { getVendorRatingSummary, type VendorRatingSummary } from '@scooproute/db';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { ProfileForm } from '@/components/vendor/ProfileForm';
import { RatingStars } from '@/components/vendor/RatingStars';
import { isDemoMode } from '@/lib/demo/mode';
import { demoRatingSummary } from '@/lib/demo/fixtures';

export const dynamic = 'force-dynamic';

export default async function VendorProfilePage() {
  let initial = { truckName: '', businessId: '', photoUrl: '', contactPhone: '' };
  let hasProfile = false;
  let dbError = false;
  let rating: VendorRatingSummary | null = null;

  try {
    const session = await getSession();
    const ctx = session?.user?.email ? await getVendorContextByEmail(session.user.email) : null;
    if (ctx?.profile) {
      hasProfile = true;
      initial = {
        truckName: ctx.profile.truckName ?? '',
        businessId: ctx.profile.businessId ?? '',
        photoUrl: ctx.profile.photoUrl ?? '',
        contactPhone: ctx.profile.contactPhone ?? '',
      };
      rating = isDemoMode() ? demoRatingSummary() : await getVendorRatingSummary(ctx.profile.id);
    }
  } catch {
    dbError = true;
  }

  return (
    <div className="flex flex-col gap-md p-margin-mobile md:p-margin-desktop">
      <header>
        <h1 className="font-heading text-headline-lg text-on-background">Profile</h1>
        <p className="mt-1 text-body-md text-on-surface-variant">
          Your truck details, shown to customers and used for verification.
        </p>
      </header>

      {dbError && (
        <Card accent="cherry">
          <CardTitle>No live data</CardTitle>
          <CardDescription>
            Couldn’t reach the database. Set <code>DATABASE_URL</code> to edit your profile.
          </CardDescription>
        </Card>
      )}

      {!dbError && !hasProfile && (
        <Card accent="cherry">
          <CardTitle>No vendor profile</CardTitle>
          <CardDescription>
            Run <code>npm run db:seed</code> (or create a profile) to edit your truck details.
          </CardDescription>
        </Card>
      )}

      {hasProfile && rating && (
        <Card accent="mint">
          <CardTitle>Reputation</CardTitle>
          {rating.count === 0 ? (
            <CardDescription>
              No ratings yet — they’ll appear here once customers rate their scoops.
            </CardDescription>
          ) : (
            <div className="mt-2 flex items-center gap-3">
              <span className="font-heading text-headline-md text-on-surface">
                {rating.average?.toFixed(1)}
              </span>
              <RatingStars rating={rating.average ?? 0} />
              <span className="text-body-md text-on-surface-variant">
                {rating.count} {rating.count === 1 ? 'rating' : 'ratings'}
              </span>
            </div>
          )}
        </Card>
      )}

      {hasProfile && (
        <Card>
          <ProfileForm initial={initial} />
        </Card>
      )}
    </div>
  );
}
