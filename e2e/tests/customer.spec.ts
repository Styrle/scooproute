import { expect, test } from '@playwright/test';
import { devLogin } from '../helpers/auth';
import { clearTransactions } from '../helpers/db';

test.beforeEach(async () => {
  await clearTransactions();
});

test.describe('Customer happy path', () => {
  test('dev-login → map renders → drop a request → it appears in History', async ({ page }) => {
    await devLogin(page, 'customer');
    await expect(page).toHaveURL(/\/map$/);

    // Map mounts (maplibre canvas) and the primary CTA is present.
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
    const requestCta = page.getByRole('button', { name: /Request a Scoop/i });
    await expect(requestCta).toBeVisible();

    // Open the Request-a-Scoop sheet and place a request (lands at the map centre).
    // The map overlays controls absolutely at the bottom; in a headless viewport
    // they sit just below the fold and can't be scrolled into view, so dispatch
    // the click directly (still fires the real React handler).
    await requestCta.dispatchEvent('click');
    const sheet = page.getByRole('dialog', { name: /Request a scoop/i });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: 'Place request' }).dispatchEvent('click');

    // Confirmation that the pin was written.
    await expect(page.getByText(/Request placed/i)).toBeVisible({ timeout: 15_000 });

    // It shows in History as a live request.
    await page.goto('/history');
    await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
    const liveRow = page.getByRole('listitem').filter({ hasText: 'Live' });
    await expect(liveRow.first()).toBeVisible();
  });
});
