// Bout en bout sur un écran de téléphone. La boutique n'appelle pas encore l'API.
import { defineConfig } from '@playwright/test';

// En local : Edge, déjà installé. En CI : E2E_BROWSER_CHANNEL=chromium.
const channel = process.env.E2E_BROWSER_CHANNEL ?? 'msedge';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    channel,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm build && pnpm start',
    url: 'http://127.0.0.1:3000/',
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
