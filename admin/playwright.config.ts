import { defineConfig, devices } from '@playwright/test';

/** L'API de test (`pnpm device:server`) doit tourner ; voir `README.md`. */
export const API = process.env.E2E_API_URL ?? 'http://127.0.0.1:3000';
export const CONTROL = process.env.E2E_CONTROL_URL ?? 'http://127.0.0.1:3100';
const PORT = 3051;

export default defineConfig({
  testDir: './test/browser',
  workers: 1,
  timeout: 90_000,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, locale: 'fr-FR', timezoneId: 'Africa/Porto-Novo', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: `pnpm next start -p ${PORT}`,
    url: `http://localhost:${PORT}/connexion`,
    env: { API_BASE_URL: API },
    reuseExistingServer: false,
  },
});
