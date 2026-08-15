import { expect, test } from '@playwright/test';

test.describe('Sign-up wizard', () => {
  test('walks Role → Details → Done and gates "Create account" on a valid form', async ({
    page,
  }) => {
    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();

    // Step 1 — pick a role.
    await page.getByRole('button', { name: /I'm a Customer/i }).click();
    await expect(page.getByRole('heading', { name: 'A bit about you' })).toBeVisible();

    // Step 2 — "Create account" is disabled until name + email + 8-char password.
    const create = page.getByRole('button', { name: /Create account/i });
    await expect(create).toBeDisabled();

    await page.getByLabel('Full name').fill('Sunny Tester');
    await page.getByLabel('Email address').fill('sunny@example.test');
    await page.getByLabel('Password').fill('short'); // < 8 chars
    await expect(create).toBeDisabled();

    await page.getByLabel('Password').fill('longenough1');
    await expect(create).toBeEnabled();

    // Step 3 — success.
    await create.click();
    await expect(page.getByRole('heading', { name: 'Sweet success!' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Explore map' })).toBeVisible();
  });

  test('in dev, the success CTA enters the app via dev-login', async ({ page }) => {
    await page.goto('/signup');
    await page.getByRole('button', { name: /I'm a Customer/i }).click();
    await page.getByLabel('Full name').fill('Sunny Tester');
    await page.getByLabel('Email address').fill('sunny@example.test');
    await page.getByLabel('Password').fill('longenough1');
    await page.getByRole('button', { name: /Create account/i }).click();

    await page.getByRole('button', { name: 'Explore map' }).click();
    await page.waitForURL('**/map');
    await expect(page).toHaveURL(/\/map$/);
  });
});
