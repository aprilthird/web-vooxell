import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests. They need the database up (docker compose up -d db db-init).
 * Playwright starts its own Next server on port 3100 with a shortened recalculation
 * (8 s) and no random failures, so the tests are deterministic.
 */
const PORT = 3100;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'es-CL',
    timezoneId: 'America/Santiago',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      RECALCULATION_DURATION_MS: '8000',
      RECALCULATION_FAILURE_RATE: '0',
      APP_USER: 'e2e@vooxell.test',
    },
  },
});
