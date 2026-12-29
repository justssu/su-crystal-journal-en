// End-to-end tests. Public tests always run; signed-in tests need a TEST account in .env.e2e
// (E2E_EMAIL, E2E_PASSWORD — never your real account; see tests/e2e/README.md).
import { defineConfig, devices } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

if (existsSync('.env.e2e')) for (const l of readFileSync('.env.e2e', 'utf8').split('\n')) {
  const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(l); if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const PORT = 5195;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true, // signed-in.spec.ts keeps its own order
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', screenshot: 'only-on-failure', launchOptions: { args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] }, locale: 'en-US', timezoneId: 'Europe/Istanbul' },
  webServer: { command: `npx vite --port ${PORT} --strictPort`, url: `http://localhost:${PORT}`, reuseExistingServer: false, timeout: 120_000,
    env: { VITE_DEV_EMAIL: '', VITE_DEV_PASSWORD: '' } }, // never the owner's own sign-in from .env.development.local,
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } } },
  ],
});
