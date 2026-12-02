import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas end-to-end. Requieren la BD levantada (docker compose up -d db db-init).
 * Playwright inicia su propio servidor de Next en el puerto 3100 con un recálculo
 * acortado (8 s) y sin fallos aleatorios, para que las pruebas sean deterministas.
 */
const PUERTO = 3100;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    locale: 'es-CL',
    timezoneId: 'America/Santiago',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx next dev -p ${PUERTO}`,
    url: `http://localhost:${PUERTO}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      RECALCULO_DURACION_MS: '8000',
      RECALCULO_PROBABILIDAD_FALLO: '0',
      APP_USER: 'e2e@vooxell.test',
    },
  },
});
