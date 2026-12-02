// Bout en bout sur un écran de téléphone, contre une API branchée sur la base
// de TEST. Les serveurs sont toujours démarrés par Playwright : un serveur déjà
// lancé (donc peut-être sur la base de développement) fait échouer le test.
import { defineConfig } from '@playwright/test';
import { E2E_ADMIN, E2E_SESSIONS } from './e2e/admin';

export default defineConfig({
  testDir: './e2e',
  globalTeardown: './e2e/global-teardown.ts',
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:3002',
    // Edge, déjà installé sous Windows : aucun navigateur à télécharger.
    channel: process.env.E2E_BROWSER_CHANNEL ?? 'msedge',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
  },
  projects: [
    { name: 'session', testMatch: /session\.setup\.ts/ },
    { name: 'tests', dependencies: ['session'] },
  ],
  webServer: [
    {
      command: 'pnpm --filter api e2e:server',
      url: 'http://127.0.0.1:3001/api/health',
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        E2E_ADMIN_EMAIL: E2E_ADMIN.email,
        E2E_ADMIN_NAME: E2E_ADMIN.name,
        E2E_ADMIN_PASSWORD: E2E_ADMIN.password,
        E2E_CATALOG_SESSION: E2E_SESSIONS.CATALOG,
        E2E_PREPARATION_SESSION: E2E_SESSIONS.PREPARATION,
        E2E_SUPPORT_SESSION: E2E_SESSIONS.SUPPORT,
      },
    },
    {
      command: 'pnpm build && pnpm start',
      url: 'http://127.0.0.1:3002/login',
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
