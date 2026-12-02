import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    // Le seed fabrique des images : plus lent sur une machine modeste.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    root: './',
    // Tout : unitaires, e2e et intégration. Demande `docker compose up -d`
    // et un apps/api/.env.test.
    include: [
      'src/**/*.spec.ts',
      'test/**/*.e2e-spec.ts',
      'test/**/*.int-spec.ts',
    ],
    globalSetup: ['./test/global-setup.ts'],
    setupFiles: ['./test/setup-env.ts'],
    // Une seule base de test : un fichier à la fois.
    fileParallelism: false,
  },
});
