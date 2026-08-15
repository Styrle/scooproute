import { expect, test } from '@playwright/test';
import { devLogin } from '../helpers/auth';
import {
  clearTransactions,
  createMatchedRequest,
  getOrderByRequest,
  seedBase,
} from '../helpers/db';

let customerId: string;
let vendorProfileId: string;

test.beforeAll(async () => {
  ({ customerId, vendorProfileId } = await seedBase());
});

test.beforeEach(async () => {
  await clearTransactions();
});

/** Click the PayPrompt and wait for the dev simulate-payment path to settle the
 * order to `paid` in the DB (the button relabels to "Starting…" mid-flight, so we
 * assert on the server state, not the button). */
async function payViaPrompt(page: import('@playwright/test').Page, requestId: string) {
  const payBtn = page.getByRole('button', { name: /^Pay £7\.00$/ });
  await expect(payBtn).toBeVisible({ timeout: 20_000 });
  // Bottom-anchored map overlay: dispatch the click (it sits below a headless
  // viewport's fold and can't be scrolled into view), which fires pay().
  await payBtn.dispatchEvent('click');
  await expect
    .poll(async () => (await getOrderByRequest(requestId))?.status, {
      timeout: 20_000,
      message: 'order should reach paid via the dev simulate-payment path',
    })
    .toBe('paid');
}

test.describe('Transaction loop', () => {
  test('pay (dev) → fulfil → rate → vendor reputation updates', async ({ page, browser }) => {
    const lng = -2.245;
    const lat = 53.4795;
    const requestId = await createMatchedRequest({
      customerId,
      vendorProfileId,
      lng,
      lat,
      quantity: 2,
      flavorNote: 'Two 99s',
    });

    await devLogin(page, 'customer');
    await payViaPrompt(page, requestId);

    // History shows the paid order.
    await page.goto('/history');
    await expect(page.getByText('The Whippy Wagon')).toBeVisible();
    await expect(page.getByText('Paid', { exact: true })).toBeVisible();

    // The vendor completes the stop (the map-driven accept/complete loop is
    // exercised server-side via the real authenticated route — canvas dragging
    // is too brittle for E2E). This fulfils the paid order.
    const vendorCtx = await browser.newContext();
    const vendorPage = await vendorCtx.newPage();
    await devLogin(vendorPage, 'vendor');
    const completeRes = await vendorPage.request.post('/api/vendor/zones/complete', {
      data: { lng, lat },
    });
    expect(completeRes.ok()).toBeTruthy();
    expect((await completeRes.json()).completed).toBe(1);
    expect((await getOrderByRequest(requestId))?.status).toBe('fulfilled');

    // Customer rates the served scoop.
    await page.goto('/history');
    await page.getByRole('button', { name: 'Rate' }).click();
    await page.getByRole('radio', { name: '5 stars' }).click();
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByLabel('Rated 5 of 5').first()).toBeVisible();

    // Reputation shows on the vendor profile.
    await vendorPage.goto('/vendor/profile');
    await expect(vendorPage.getByText('Reputation')).toBeVisible();
    await expect(vendorPage.getByText('5.0')).toBeVisible();
    await expect(vendorPage.getByText(/\b1 rating\b/)).toBeVisible();

    await vendorCtx.close();
  });

  test('vendor refund of a paid order moves it to refunded and drops it from takings', async ({
    page,
    browser,
  }) => {
    const requestId = await createMatchedRequest({
      customerId,
      vendorProfileId,
      lng: -2.25,
      lat: 53.47,
      quantity: 2,
    });

    await devLogin(page, 'customer');
    await payViaPrompt(page, requestId);

    // Vendor refunds from the sales page (confirm dialog → refund route).
    const vendorCtx = await browser.newContext();
    const vendorPage = await vendorCtx.newPage();
    vendorPage.on('dialog', (d) => d.accept());
    await devLogin(vendorPage, 'vendor');
    await vendorPage.goto('/vendor/sales');

    const takings = vendorPage.getByText('Total takings').locator('..');
    await expect(takings).toContainText('£7.00');

    await vendorPage.getByRole('button', { name: 'Refund' }).click();
    await expect(vendorPage.getByText('Refunded', { exact: true })).toBeVisible();
    await expect(takings).toContainText('£0.00'); // dropped from takings

    expect((await getOrderByRequest(requestId))?.status).toBe('refunded');
    await vendorCtx.close();
  });
});
