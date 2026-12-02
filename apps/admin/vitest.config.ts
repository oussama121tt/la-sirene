import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    // Les assertions du DOM (toBeInTheDocument…) pour tous les tests.
    setupFiles: ['@testing-library/jest-dom/vitest'],
    env: { NEXT_PUBLIC_API_URL: 'http://localhost:3001' },
  },
});
