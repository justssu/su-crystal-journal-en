// Main flows with a TEST account: sign in → task (add, complete, delete + undo) → page (create, rename, delete) → trash.
// Skipped when E2E_EMAIL / E2E_PASSWORD are not set. Everything it creates is moved to the trash at the end.
import { expect, test, type Page } from '@playwright/test';

const EMAIL = process.env.E2E_EMAIL, PASSWORD = process.env.E2E_PASSWORD;
test.skip(!EMAIL || !PASSWORD, 'Set E2E_EMAIL and E2E_PASSWORD in .env.e2e (test account) to run signed-in tests');
test.describe.configure({ mode: 'serial' });

async function signIn(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'I have an account' }).click(); // the cover comes first
  await page.locator('#l-email').fill(EMAIL!);
  await page.locator('#l-pass').fill(PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('#l-email')).toHaveCount(0, { timeout: 30_000 });
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw new Error(`Page error: ${e.message}`); });
  await signIn(page);
});

test('Home opens after sign-in', async ({ page }) => {
  await expect(page.locator('.main')).toBeVisible();
  await expect(page.getByText('Something went wrong')).toHaveCount(0);
});

test('task: add, complete, delete and undo', async ({ page }) => {
  const title = `E2E task ${Date.now()}`;
  await page.goto('/tasks');
  const input = page.getByRole('textbox', { name: /Add a task for today/ });
  await input.fill(title);
  await input.press('Enter');
  const row = page.locator('.task-row', { hasText: title });
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: 'Complete' }).click();
  await expect(row).toHaveClass(/done/);

  await row.getByRole('button', { name: `Delete ${title}` }).click({ force: true });
  await expect(page.locator('.task-row', { hasText: title })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.task-row', { hasText: title })).toBeVisible();

  await page.locator('.task-row', { hasText: title }).getByRole('button', { name: `Delete ${title}` }).click({ force: true });
  await expect(page.locator('.task-row', { hasText: title })).toHaveCount(0);
});

test('page: create, rename, delete', async ({ page }) => {
  const title = `E2E page ${Date.now()}`;
  await page.goto('/pages');
  await page.getByRole('button', { name: 'New page' }).first().click();
  const t = page.getByRole('textbox', { name: 'Page title' });
  await expect(t).toBeVisible();
  await t.fill(title);
  await t.press('Enter');
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Page title' })).toHaveValue(title);

  await page.getByRole('button', { name: 'Delete page' }).click();
  await page.getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByRole('textbox', { name: 'Page title' })).toHaveCount(0);
});

test('trash lists deleted items', async ({ page }) => {
  await page.goto('/trash');
  await expect(page.getByText(/E2E (task|page)/).first()).toBeVisible();
});

test('main screens open without crashing', async ({ page }) => {
  for (const path of ['/calendar/month', '/calendar/week', '/calendar/agenda', '/projects', '/ideas', '/contacts', '/gallery', '/files', '/templates', '/settings']) {
    await page.goto(path);
    await expect(page.locator('.main')).toBeVisible();
    await expect(page.getByText('Something went wrong'), path).toHaveCount(0);
  }
});
