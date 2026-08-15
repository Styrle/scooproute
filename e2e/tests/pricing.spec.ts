import { expect, test } from '@playwright/test';

test.describe('Pricing page', () => {
  test('shows the three tiers with their headline figures', async ({ page }) => {
    await page.goto('/pricing');
    await expect(page.getByRole('heading', { name: 'Sno-Cone' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Classic Scoop' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sprinkle Elite' })).toBeVisible();

    await expect(page.getByText('£0', { exact: false })).toBeVisible();
    await expect(page.getByText('£29', { exact: false })).toBeVisible();
    await expect(page.getByText('£99', { exact: false })).toBeVisible();

    await expect(page.getByText('MOST POPULAR')).toBeVisible(); // the featured tier
  });

  test('FAQ accordion opens and closes', async ({ page }) => {
    await page.goto('/pricing');
    const first = page.getByRole('button', { name: 'Can I change my plan later?' });
    // First item is open by default.
    await expect(first).toHaveAttribute('aria-expanded', 'true');

    // A closed item opens on click…
    const second = page.getByRole('button', { name: 'Is there a long-term contract?' });
    await expect(second).toHaveAttribute('aria-expanded', 'false');
    await second.click();
    await expect(second).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('Every paid plan is month-to-month', { exact: false })).toBeVisible();

    // …and closes again on a second click.
    await second.click();
    await expect(second).toHaveAttribute('aria-expanded', 'false');
  });
});
