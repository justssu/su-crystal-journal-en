// Screens anyone can open without an account.
import { expect, test, type Page } from '@playwright/test';

/** The cover comes first, the sign-in form is behind it. */
const openLogin = async (page: Page) => { await page.goto('/'); await page.getByRole('button', { name: 'I have an account' }).click(); };

test('sign-in screen loads without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openLogin(page);
  await expect(page.locator('#l-email')).toBeVisible();
  await expect(page.locator('#l-pass')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('sign-up asks for the terms and an 8+ character password', async ({ page }) => {
  await openLogin(page);
  await page.getByRole('button', { name: /Create one/ }).click();
  await expect(page.locator('#l-name')).toBeVisible();
  await expect(page.locator('.login-agree input[type=checkbox]')).toBeVisible();
  await expect(page.locator('#l-pass')).toHaveAttribute('minlength', '8');
});

test('wrong password shows a friendly message', async ({ page }) => {
  await openLogin(page);
  await page.locator('#l-email').fill('nobody-e2e@invalid.test');
  await page.locator('#l-pass').fill('wrong-password-123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText(/Incorrect email or password|Too many attempts/)).toBeVisible();
});

for (const path of ['/privacy', '/terms']) {
  test(`${path} opens without signing in`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h1, h2').first()).toBeVisible();
    await expect(page.locator('#l-email')).toHaveCount(0);
  });
}

test('EN / TR switch translates the sign-in screen', async ({ page }) => {
  await openLogin(page);
  await page.getByRole('button', { name: /^TR$|Türkçe/ }).first().click();
  await expect(page.getByRole('button', { name: 'Giriş yap' })).toBeVisible();
  await page.getByRole('button', { name: /^EN$|English/ }).first().click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});
