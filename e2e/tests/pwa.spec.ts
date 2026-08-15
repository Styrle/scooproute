import { expect, test } from '@playwright/test';

test.describe('PWA', () => {
  test('serves a valid web manifest', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest');
    expect(res.status()).toBe(200);
    const m = await res.json();
    expect(m.name).toBe('ScoopRoute');
    expect(m.start_url).toBe('/map');
    expect(m.display).toBe('standalone');
    expect(Array.isArray(m.icons)).toBe(true);
    expect(m.icons.length).toBeGreaterThan(0);
  });

  test('manifest icons all resolve (200)', async ({ request }) => {
    const m = await (await request.get('/manifest.webmanifest')).json();
    for (const icon of m.icons as Array<{ src: string }>) {
      const res = await request.get(icon.src);
      expect(res.status(), icon.src).toBe(200);
      expect(res.headers()['content-type']).toContain('image/png');
    }
  });

  test('offline fallback page renders', async ({ page }) => {
    await page.goto('/offline');
    await expect(page.getByRole('heading', { name: /You.?re offline/i })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Try again' })).toBeVisible();
  });
});
