// Bout en bout sur un écran de téléphone. L'API de test (base « _e2e » et index
// « products_e2e », recréés à chaque exécution) est démarrée en même temps que
// la boutique : jamais la base de développement.
import { defineConfig } from '@playwright/test';
import {
  E2E_API_INTERNAL_URL,
  E2E_API_URL,
  E2E_REVALIDATE_SECRET,
  E2E_SITE_URL,
} from '../../packages/config/e2e-env';

// En local : Edge, déjà installé. En CI : E2E_BROWSER_CHANNEL=chromium.
const channel = process.env.E2E_BROWSER_CHANNEL ?? 'msedge';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  projects: [
    { name: 'session', testMatch: /session\.setup\.ts/ },
    { name: 'tests', dependencies: ['session'] },
  ],
  use: {
    baseURL: 'http://localhost:3000',
    channel,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'pnpm --filter api e2e:server',
      url: 'http://127.0.0.1:3001/api/health',
      reuseExistingServer: false,
      timeout: 240_000,
    },
    {
      command: 'node e2e/clean-next.mjs && pnpm build && pnpm start',
      url: 'http://127.0.0.1:3000/',
      reuseExistingServer: false,
      timeout: 240_000,
      env: {
        NEXT_PUBLIC_API_URL: E2E_API_URL,
        API_INTERNAL_URL: E2E_API_INTERNAL_URL,
        REVALIDATE_SECRET: E2E_REVALIDATE_SECRET,
        SITE_URL: E2E_SITE_URL,
      },
    },
  ],
});
