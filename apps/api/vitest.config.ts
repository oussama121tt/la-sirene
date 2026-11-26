import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Tout : unitaires, e2e et intégration. Les deux derniers demandent
    // `docker compose up -d` et un apps/api/.env.
    include: [
      'src/**/*.spec.ts',
      'test/**/*.e2e-spec.ts',
      'test/**/*.int-spec.ts',
    ],
  },
});
