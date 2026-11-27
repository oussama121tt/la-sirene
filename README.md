# La Sirène

Boutique en ligne de matériel de pêche en Tunisie.

| Dossier           | Contenu                                 | Adresse locale        |
| ----------------- | --------------------------------------- | --------------------- |
| `apps/boutique`   | Boutique (Next.js)                      | http://localhost:3000 |
| `apps/api`        | API (NestJS), seule à accéder à la base | http://localhost:3001 |
| `apps/admin`      | Administration (Next.js)                | http://localhost:3002 |
| `packages/ui`     | Charte et composants (Tailwind CSS 4)   |                       |
| `packages/config` | Configuration TypeScript partagée       |                       |

## Prérequis

- Node 24 LTS (voir `.nvmrc` ; avec nvm pour Windows : `nvm use 24.22.3`)
- pnpm 12
- Docker

## Démarrage

```sh
pnpm install
cp .env.example .env                                  # puis adapter
cp apps/api/.env.example apps/api/.env                # puis adapter
cp apps/admin/.env.example apps/admin/.env.local
cp apps/boutique/.env.example apps/boutique/.env.local
docker compose up -d
pnpm --filter api db:migrate
pnpm --filter api admin:create                        # premier administrateur
pnpm dev                                              # les trois applications
```

Ouvrir les adresses avec `localhost`, pas `127.0.0.1` : l'API n'autorise que ces
origines, et les cookies de session en dépendent.

La configuration de l'API est décrite dans [apps/api/README.md](apps/api/README.md).

## Logo

Le fichier source est `assets/logo-la-sirene.png`. Après l'avoir remplacé,
`pnpm logo` régénère les images, favicons et icônes des deux sites.

## Vérifications

```sh
pnpm verify        # lint, types, tests et build (Docker lancé)
pnpm test:e2e      # parcours sur un écran de téléphone
```

`pnpm test:e2e` utilise Microsoft Edge, déjà installé sous Windows (autre
navigateur : variable `E2E_BROWSER_CHANNEL`). Il démarre sa propre API sur la
base `peche_test` : **arrêter `pnpm dev` avant**, sinon il refuse de démarrer.
Il demande `apps/api/.env.test`.

## Intégration continue

`.github/workflows/ci.yml` s'exécute à chaque envoi et pull request vers `main` :
installation, migration d'une base de test, lint, types, tests, build, Playwright
(Chromium) et audit des dépendances. Une faille haute ou critique dans une
dépendance, de production ou de développement, fait échouer la CI. Elle n'utilise aucun secret : les
valeurs du workflow sont fictives. En cas d'échec, le rapport Playwright est
joint à l'exécution.

Les actions sont épinglées par commit. Dependabot (`.github/dependabot.yml`)
propose chaque semaine les mises à jour npm et GitHub Actions.

Avant d'envoyer : `pnpm verify`, puis `pnpm test:e2e`.

## Tester depuis un téléphone

Sur un Wi-Fi de confiance, avec par exemple l'adresse `192.168.1.20` :

1. Dans `apps/api/.env` : `HOST=0.0.0.0`,
   `CORS_ORIGINS=http://192.168.1.20:3000` et
   `ADMIN_ORIGINS=http://192.168.1.20:3002`.
2. Dans les `.env.local` des fronts :
   `NEXT_PUBLIC_API_URL=http://192.168.1.20:3001`.
3. Lancer, chacun dans son terminal :

```sh
pnpm build
pnpm --filter api start:prod
pnpm --filter boutique start -H 0.0.0.0
pnpm --filter admin start -H 0.0.0.0
```

`NODE_ENV=development` doit rester dans `apps/api/.env` : sans HTTPS, des cookies
`Secure` seraient refusés. Remettre les valeurs d'origine après le test.

## Télémétrie

Le projet n'envoie pas de télémétrie.

- **Turborepo** : désactivée par `TURBO_TELEMETRY_DISABLED=1` dans les scripts du
  `package.json` racine. Le réglage `shellEmulator` de `pnpm-workspace.yaml` rend
  cette syntaxe valable sous Windows. Turborepo n'a pas de réglage commitable :
  un appel direct (`pnpm exec turbo`) n'est pas couvert. Pour le couvrir, une
  fois par machine : `pnpm exec turbo telemetry disable`.
- **Next.js** : `NEXT_TELEMETRY_DISABLED=1` dans les scripts des fronts.
- **Prisma** : désactivée dans `apps/api/prisma.config.ts`.
- **Meilisearch** : `MEILI_NO_ANALYTICS` dans `docker-compose.yml` et la CI.

## À faire avant la mise en ligne

- Remplacer le numéro factice dans `apps/boutique/src/lib/shop.ts`.
