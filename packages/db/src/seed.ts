import 'dotenv/config';
import { db } from './client';
import { users, vendorProfiles, menuItems, scoopRequests } from './schema';

/** Minimal seed for local development (Manchester city centre, roughly). */
async function main() {
  const [vendorUser] = await db
    .insert(users)
    .values({ name: 'Cone Wanderer', email: 'vendor@scooproute.test', role: 'vendor' })
    .onConflictDoNothing({ target: users.email })
    .returning();

  const [customer] = await db
    .insert(users)
    .values({ name: 'Sunny Customer', email: 'customer@scooproute.test', role: 'customer' })
    .onConflictDoNothing({ target: users.email })
    .returning();

  if (!vendorUser || !customer) {
    console.log('Seed users already present — skipping.');
    return;
  }

  const [vendor] = await db
    .insert(vendorProfiles)
    .values({
      userId: vendorUser.id,
      truckName: 'The Whippy Wagon',
      isOnline: true,
      location: { lng: -2.2426, lat: 53.4808 },
      lastSeenAt: new Date(),
    })
    .returning();

  if (!vendor) return;

  await db.insert(menuItems).values([
    { vendorId: vendor.id, name: 'Strawberry Swirl', priceCents: 350 },
    { vendorId: vendor.id, name: 'Mint Choc Chip', priceCents: 350 },
    { vendorId: vendor.id, name: 'Vanilla 99', priceCents: 300 },
  ]);

  await db.insert(scoopRequests).values({
    customerId: customer.id,
    quantity: 2,
    flavorNote: 'Two 99s please',
    location: { lng: -2.245, lat: 53.4795 },
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
  });

  console.log('✅ Seed complete');
}

main()
  .catch((err) => {
    console.error('❌ Seed failed');
    console.error(err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
