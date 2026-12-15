import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end suite for the built app, seeded from the Jest e2e coverage.
 * The API webServer boots one embedded PostgreSQL, seeds the demo catalogue and
 * starts Nest under it; the web server builds and previews the SPA. Tests then
 * drive the real UI in Chromium.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'ar-EG',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'NODE_ENV=test FRONTEND_URL=http://localhost:4173 JWT_ACCESS_SECRET=e2e-access-secret JWT_REFRESH_SECRET=e2e-refresh-secret MAIL_DRIVER=log npm run start:e2e',
      cwd: '../backend',
      url: 'http://localhost:3000/api/health',
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: 'npm run build && npm run preview -- --port 4173',
      cwd: '.',
      url: 'http://localhost:4173',
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
