# API La Sirène

API de la boutique (NestJS 12, Fastify, Prisma, PostgreSQL, Meilisearch).
C'est la seule application qui accède à la base. Toutes les routes commencent par `/api`.

## Démarrage

Depuis la racine du dépôt :

```sh
pnpm install
docker compose up -d
cp apps/api/.env.example apps/api/.env    # puis adapter
pnpm --filter api db:migrate
pnpm --filter api db:seed                 # données de démonstration
pnpm --filter api admin:create            # premier administrateur
cp apps/api/.env.test.example apps/api/.env.test   # pour les tests
pnpm --filter api dev
```

Vérification : `GET http://127.0.0.1:3001/api/health` renvoie
`{"status":"ok","db":"ok","search":"ok"}`, ou une réponse 503 si une dépendance est en panne.

## Commandes (`pnpm --filter api <commande>`)

| Commande       | Rôle                                                 |
| -------------- | ---------------------------------------------------- |
| `dev`          | API avec rechargement automatique                    |
| `build`        | Compilation dans `dist/`                             |
| `start:prod`   | Lance la version compilée                            |
| `test`         | Tous les tests (voir « Tests »)                      |
| `test:e2e`     | Tests e2e seulement                                  |
| `lint`         | oxlint                                               |
| `db:generate`  | Régénère le client Prisma                            |
| `db:migrate`   | `prisma migrate dev`                                 |
| `admin:create` | Crée un administrateur (`--force` s'il en existe un) |
| `db:seed`      | Données de démonstration (interdit en production)    |

Après une modification de `prisma/schema.prisma` : `db:migrate`, puis `db:generate`.

## Variables d'environnement (`apps/api/.env`)

L'API refuse de démarrer si une variable obligatoire manque ou est invalide.

| Variable                  | Obligatoire | Rôle                                              |
| ------------------------- | ----------- | ------------------------------------------------- |
| `PORT`                    | oui         | Port d'écoute (`3001`)                            |
| `HOST`                    | oui         | Adresse d'écoute (`127.0.0.1`)                    |
| `DATABASE_URL`            | oui         | Connexion PostgreSQL                              |
| `MEILI_HOST`              | oui         | URL de Meilisearch                                |
| `MEILI_API_KEY`           | oui         | Clé d'API Meilisearch (jamais la clé maître)      |
| `CORS_ORIGINS`            | oui         | Origines autorisées, séparées par des virgules    |
| `NODE_ENV`                | non         | `development` en local ; sinon cookies `Secure`   |
| `SESSION_MAX_AGE_MINUTES` | non         | Durée maximale d'une session (`480`, au plus 480) |
| `SESSION_IDLE_MINUTES`    | non         | Expiration après inactivité (`30`, au plus 30)    |
| `THROTTLE_LIMIT`          | non         | Requêtes par IP et par fenêtre (`100`)            |
| `THROTTLE_TTL_MS`         | non         | Durée de la fenêtre en millisecondes (`60000`)    |

Pour obtenir la clé Meilisearch, appeler `GET http://127.0.0.1:7700/keys` avec la
clé maître du `.env` racine, et copier la clé « Default Admin API Key ».

## Tests

Les tests utilisent uniquement la base `peche_test` du même conteneur, décrite
par `apps/api/.env.test` (non commité). Elle est créée et migrée avant les
tests. Le nom de la base doit finir par `_test`, sinon rien ne se lance : les
tests y effacent des données. Ils ne touchent jamais la base de développement.

## Connexion administrateur

Connexion par mot de passe seul : 8 à 128 caractères, au moins une majuscule et
un chiffre. Cinq échecs bloquent le compte 15 minutes.

| Route (sous `/api/admin/auth`) | Accès    | Limite par IP |
| ------------------------------ | -------- | ------------- |
| `GET /csrf`                    | public   | 5 / min       |
| `POST /login`                  | public   | 5 / min       |
| `GET /me`                      | connecté | 100 / min     |
| `POST /logout`                 | connecté | 100 / min     |
| `POST /logout-all`             | connecté | 100 / min     |
| `POST /password`               | connecté | 100 / min     |

- Toute route `/api/admin/**` est fermée sauf si elle porte `@Public()`.
  `@Roles(...)` restreint par rôle.
- Toute requête `POST`, `PUT`, `PATCH` ou `DELETE` exige une `Origin` listée dans
  `CORS_ORIGINS` et l'en-tête `X-CSRF-Token`, égal au cookie `csrf_token`.
  Le front obtient ce jeton par `GET /csrf` et le garde (route limitée).
- En production, le front d'administration et l'API doivent être sur le même
  site (ex. `admin.exemple.tn` et `api.exemple.tn`), à cause de `SameSite=Strict`.

## Tester depuis un téléphone

Le téléphone et l'ordinateur doivent être sur le même réseau Wi-Fi de confiance.

1. Dans `apps/api/.env`, mettre `HOST=0.0.0.0`, puis relancer l'API.
2. Trouver l'adresse IP de l'ordinateur (`ipconfig`), par exemple `192.168.1.20`.
3. Sur le téléphone, ouvrir `http://192.168.1.20:3001/api/health`.
4. Pour qu'un front ouvert sur le téléphone appelle l'API, ajouter son origine
   à `CORS_ORIGINS`, par exemple `http://192.168.1.20:3000`.

Windows peut demander d'autoriser Node dans le pare-feu : réseaux privés
uniquement. Remettre `HOST=127.0.0.1` après le test.
