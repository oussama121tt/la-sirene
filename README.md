# La Sirène

Boutique en ligne de matériel de pêche en Tunisie.

## Prérequis

- Node 24 LTS (voir `.nvmrc` ; avec nvm pour Windows : `nvm use 24.22.3`)
- pnpm 12
- Docker

## Démarrage

```sh
pnpm install
cp .env.example .env     # puis adapter
docker compose up -d
pnpm dev
```

La configuration de l'API est décrite dans [apps/api/README.md](apps/api/README.md).

## Télémétrie

Le projet n'envoie pas de télémétrie.

- **Turborepo** : désactivée par `TURBO_TELEMETRY_DISABLED=1` dans les scripts du
  `package.json` racine (`pnpm dev`, `build`, `lint`, `test`). Le réglage
  `shellEmulator` de `pnpm-workspace.yaml` rend cette syntaxe valable sous Windows.
  Turborepo n'a pas de réglage commitable : un appel direct (`pnpm exec turbo`)
  n'est pas couvert. Pour le couvrir, une fois par machine :
  `pnpm exec turbo telemetry disable`.
- **Prisma** : désactivée dans `apps/api/prisma.config.ts`.
