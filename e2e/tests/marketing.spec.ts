import { expect, test } from '@playwright/test';

test.describe('Marketing / public site', () => {
  test('landing page loads with hero and role CTAs', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /Drop a pin\. Watch a van approach\./i }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Find ice cream' })).toBeVisible();
    // "Start Vending" (nav) and "Start vending" (hero) both point at /signup.
    await expect(page.getByRole('link', { name: /start vending/i }).first()).toBeVisible();
  });

  test('nav links resolve and on-page anchors scroll', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation');

    // Pricing navigates to its own route.
    await nav.getByRole('link', { name: 'Pricing' }).click();
    await expect(page).toHaveURL(/\/pricing$/);

    await page.goto('/');
    // Features / Contact are same-page anchors; their targets exist and the URL
    // gets the hash on click.
    await expect(page.locator('#features')).toBeVisible();
    await expect(page.locator('#contact')).toBeVisible();
    await nav.getByRole('link', { name: 'Features' }).click();
    await expect(page).toHaveURL(/#features$/);
    await nav.getByRole('link', { name: 'Contact' }).click();
    await expect(page).toHaveURL(/#contact$/);
    await nav.getByRole('link', { name: 'Home' }).click();
    await expect(page).toHaveURL(/\/$|\/#?$/);
  });

  test('no dead internal links on landing or pricing', async ({ page, request }) => {
    for (const path of ['/', '/pricing']) {
      await page.goto(path);
      const hrefs = await page.locator('a[href^="/"]').evaluateAll((els) =>
        Array.from(new Set(els.map((e) => (e as HTMLAnchorElement).getAttribute('href')))).filter(
          (h): h is string => !!h,
        ),
      );
      expect(hrefs.length).toBeGreaterThan(0);
      for (const href of hrefs) {
        // Strip any hash; "/" + "/#features" etc. all resolve to a real route.
        const url = href.split('#')[0] || '/';
        const res = await request.get(url, { maxRedirects: 0 });
        // 200 OK, or a redirect to a guarded route (login) — never 404/500.
        expect(res.status(), `${href} (${path})`).toBeLessThan(400);
      }
    }
  });
});
