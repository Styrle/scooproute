import { expect, test } from '@playwright/test';
import { devLogin, expectOk } from '../helpers/auth';
import { clearTransactions, createLiveRequest, seedBase } from '../helpers/db';

let customerId: string;

test.beforeAll(async () => {
  ({ customerId } = await seedBase());
});

test.beforeEach(async () => {
  await clearTransactions();
});

test.describe('Vendor happy path', () => {
  test('dashboard renders the demand tiles', async ({ page }) => {
    await devLogin(page, 'vendor');
    await expect(page).toHaveURL(/\/vendor\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    for (const label of ['Live requests', 'Scoops requested', 'Active zones', 'Active routes']) {
      await expect(page.getByText(label)).toBeVisible();
    }
  });

  test('reflects seeded demand and accepts → completes a zone', async ({ page }) => {
    // Two live pins in the same 0.002° cell → one demand zone of size 2.
    // Base on an exact grid multiple (…/0.002 is integer) so the +0.0004 offset
    // can't tip the second pin across a cell boundary.
    const lng = -2.244; // -2.244 / 0.002 = -1122 (exact)
    const lat = 53.48; //  53.48  / 0.002 =  26740 (exact)
    await createLiveRequest({ customerId, lng, lat, quantity: 2 });
    await createLiveRequest({ customerId, lng: lng + 0.0004, lat: lat + 0.0004, quantity: 1 });

    await devLogin(page, 'vendor');
    // Dashboard counts the live demand.
    const liveTile = page.getByText('Live requests').locator('..');
    await expect(liveTile).toContainText('2');

    // The demand surface loads.
    await page.goto('/vendor/demand');
    await expect(page).toHaveURL(/\/vendor\/demand$/);

    // Accept the zone, then complete the stop, via the real vendor routes
    // (the in-map accept/complete buttons drive these same endpoints).
    const accept = await page.request.post('/api/vendor/zones/accept', { data: { lng, lat } });
    expectOk(accept.status(), 'accept');
    expect((await accept.json()).reserved).toBe(2);

    const complete = await page.request.post('/api/vendor/zones/complete', { data: { lng, lat } });
    expectOk(complete.status(), 'complete');
    expect((await complete.json()).completed).toBe(2);
  });
});
