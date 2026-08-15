import { expect, type Page } from '@playwright/test';

/**
 * Sign in via the dev-login forms on /login (no third-party keys needed). The
 * "As customer" / "As vendor" buttons are server-action submits that redirect to
 * the role's home.
 */
export async function devLogin(page: Page, role: 'customer' | 'vendor'): Promise<void> {
  await page.goto('/login');
  await page.getByRole('button', { name: role === 'vendor' ? 'As vendor' : 'As customer' }).click();
  await page.waitForURL(role === 'vendor' ? '**/vendor/dashboard' : '**/map');
}

/** Assert a server response (any method) succeeded. */
export function expectOk(status: number, ctx = 'request'): void {
  expect(status, `${ctx} should succeed`).toBeLessThan(400);
}
