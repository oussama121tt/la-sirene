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

| Commande        | Rôle                                                 |
| --------------- | ---------------------------------------------------- |
| `dev`           | API avec rechargement automatique                    |
| `build`         | Compilation dans `dist/`                             |
| `start:prod`    | Lance la version compilée                            |
| `test`          | Tous les tests (voir « Tests »)                      |
| `test:e2e`      | Tests e2e seulement                                  |
| `lint`          | oxlint                                               |
| `db:generate`   | Régénère le client Prisma                            |
| `db:migrate`    | `prisma migrate dev`                                 |
| `admin:create`  | Crée un administrateur (`--force` s'il en existe un) |
| `db:seed`       | Données de démonstration (interdit en production)    |
| `db:demo-reset` | Recrée les produits de démonstration (base locale)   |
| `db:dev-reset`  | Efface la base locale, puis seed, démo et index (jamais en production) |
| `search:reindex` | Reconstruit l'index Meilisearch et l'échange sans interruption |
| `stock:reconcile` | Remet les alertes de stock d'accord avec le stock (idempotent) |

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
| `CORS_ORIGINS`            | oui         | Origines de la boutique (routes publiques)        |
| `ADMIN_ORIGINS`           | oui         | Origines de l'administration (`/api/admin/**`)    |
| `UPLOAD_DIR`              | si local    | Dossier des images, hors du code source (`STORAGE_DRIVER=local`, défaut) ; ignoré avec `STORAGE_DRIVER=s3` |
| `NODE_ENV`                | non         | `development` en local ; sinon cookies `Secure`   |
| `SESSION_MAX_AGE_MINUTES` | non         | Durée maximale d'une session (`480`, au plus 480) |
| `SESSION_IDLE_MINUTES`    | non         | Expiration après inactivité (`30`, au plus 30)    |
| `THROTTLE_LIMIT`          | non         | Requêtes par IP et par route (`100`)              |
| `USER_THROTTLE_LIMIT`     | non         | Admin : requêtes par utilisateur (`300`)          |
| `ADMIN_IP_THROTTLE_LIMIT` | non         | Admin : plafond par IP (`1500`)                   |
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
  la liste voulue (`ADMIN_ORIGINS` sous `/api/admin`, `CORS_ORIGINS`
  ailleurs) et l'en-tête `X-CSRF-Token`, égal au cookie `csrf_token`.
  Le front obtient ce jeton par `GET /csrf` et le garde (route limitée).
- En production, le front d'administration et l'API doivent être sur le même
  site (ex. `admin.exemple.tn` et `api.exemple.tn`), à cause de `SameSite=Strict`.

## Catégories

Deux types : techniques et familles, sur deux niveaux au maximum.

| Route                                 | Accès          |
| ------------------------------------- | -------------- |
| `GET /api/categories`                 | public         |
| `GET /api/admin/categories`           | ADMIN, CATALOG |
| `POST /api/admin/categories`          | ADMIN, CATALOG |
| `PATCH /api/admin/categories/reorder` | ADMIN, CATALOG |
| `PATCH /api/admin/categories/:id`     | ADMIN, CATALOG |
| `DELETE /api/admin/categories/:id`    | ADMIN, CATALOG |

- Une catégorie avec des produits ou des sous-catégories ne se supprime pas
  (409) : la désactiver. Ses sous-catégories sont alors masquées aussi.
- Chaque écriture est tracée dans `AuditLog`.
- `db:seed` rétablit les noms et l'ordre de la liste officielle, sans toucher à
  l'état actif ni à l'introduction.

## Photos

| Route (ADMIN, CATALOG)                           | Rôle                  |
| ------------------------------------------------ | --------------------- |
| `PUT /api/admin/categories/:id/image`            | ajouter ou remplacer  |
| `DELETE /api/admin/categories/:id/image`         | supprimer             |
| `GET /api/admin/products/:id/images`             | liste                 |
| `POST /api/admin/products/:id/images`            | ajouter (10 au total) |
| `PATCH /api/admin/products/:id/images/reorder`   | ordre                 |
| `PATCH /api/admin/products/:id/images/:imageId`  | texte alternatif      |
| `DELETE /api/admin/products/:id/images/:imageId` | supprimer             |

- JPEG, PNG ou WebP, 10 Mo et 50 millions de pixels au maximum. Le type est lu
  dans le contenu du fichier.
- Chaque image est réencodée en WebP (400, 800 et 1600 px), sans métadonnées.
- Les réponses donnent `{ "400": url, "800": url, "1600": url }`.
- Les fichiers sont dans `UPLOAD_DIR` (`storage/uploads/` à la racine), sous
  `categories/` et `products/`, nommés `<uuid>-<largeur>.webp`, et servis sous
  `/media/` avec un cache d'un an. **Ce dossier est à sauvegarder avec la base.**

## Marques et caractéristiques

| Route                                                             | Accès          |
| ----------------------------------------------------------------- | -------------- |
| `GET /api/brands`                                                 | public         |
| `GET, POST /api/admin/brands`                                     | ADMIN, CATALOG |
| `PATCH, DELETE /api/admin/brands/:id`                             | ADMIN, CATALOG |
| `PUT, DELETE /api/admin/brands/:id/logo`                          | ADMIN, CATALOG |
| `GET, POST /api/admin/categories/:id/attributes`                  | ADMIN, CATALOG |
| `PATCH /api/admin/categories/:id/attributes/reorder`              | ADMIN, CATALOG |
| `PATCH, DELETE /api/admin/categories/:id/attributes/:attributeId` | ADMIN, CATALOG |

Les caractéristiques se définissent sur les familles ; une sous-famille hérite
de son parent. Les valeurs sont stockées par clé dans `Product.attributes` ou
`ProductVariant.attributes`, selon le niveau :

```json
{ "nombre_d_elements": 3, "materiau": "carbone", "usages": ["bord"] }
```

| Type          | Valeur                |
| ------------- | --------------------- |
| `NUMBER`      | nombre (`4.2`)        |
| `TEXT`        | texte                 |
| `SELECT`      | id d'option           |
| `MULTISELECT` | liste d'ids d'options |
| `BOOLEAN`     | `true` ou `false`     |

L'id d'une option ne change pas quand on la renomme. La clé d'une
caractéristique ne change jamais. Pour contrôler des valeurs :
`AttributesService.validate(categoryIds, niveau, valeurs)`.

## Tester depuis un téléphone

Voir [le README à la racine](../../README.md). Pour l'API seule : `HOST=0.0.0.0`
dans `.env`, puis ouvrir `http://<adresse-du-PC>:3001/api/health`. Réseau Wi-Fi
de confiance uniquement (pare-feu Windows : réseaux privés), et remettre
`HOST=127.0.0.1` après le test.

## Produits (`/api/admin/products`)

Lecture : tous les rôles. Écriture : ADMIN et CATALOG. Le prix d'achat
(`costPrice`) n'est lu et saisi que par ADMIN.

| Route                                         | Rôle                                   |
| --------------------------------------------- | -------------------------------------- |
| `GET /`                                       | Liste (voir les paramètres ci-dessous) |
| `GET /:id`                                    | Fiche et caractéristiques à remplir    |
| `POST /`                                      | Crée un brouillon et ses variantes     |
| `PATCH /:id`                                  | Modifie le produit                     |
| `PATCH /:id/status`                           | Publie, archive, remet en brouillon    |
| `DELETE /:id?updatedAt=…`                     | Supprime un brouillon                  |
| `POST /:id/duplicate`                         | Copie en brouillon                     |
| `POST /:id/variants`                          | Ajoute une variante                    |
| `PATCH /:id/variants/:variantId`              | Modifie une variante                   |
| `DELETE /:id/variants/:variantId?updatedAt=…` | Supprime une variante                  |
| `PATCH /:id/variants/reorder`                 | Ordre des variantes                    |

Liste : `page`, `pageSize` (25, 100 au maximum), `search` (nom, SKU,
code-barres), `status`, `familyId`, `techniqueId`, `brandId`,
`lowStock=true`, `outOfStock=true`, `sort` (`date`, `name`, `price`, `stock`),
`order` (`asc`, `desc`).

- Chaque modification envoie le `updatedAt` reçu ; une version dépassée est
  refusée (409). La réponse porte le nouveau.
- Les montants sont des chaînes à 3 décimales (`"125.500"`).
- `initialStock` n'existe qu'à la création d'une variante. Le stock ne se
  modifie pas par ces routes.
- Disponibilité : `availabilityStatus` vaut `IN_STOCK` dès qu'il y a du stock ;
  sinon `availability` (`OUT_OF_STOCK`, `INCOMING`, `ON_ORDER`).
- SKU proposé : trois lettres de la famille, numéro du produit, numéro de la
  variante (`CAN-0042-1`).
- `PATCH /:id` accepte `defaultVariant` pour un produit à une seule variante.
- `POST /:id/family-preview` `{ familyId }` : ce qu'un changement de famille
  effacerait (ADMIN, CATALOG).
- Un refus de publication (422) donne la liste `missing`.
- Transitions : brouillon → publié → archivé → brouillon.

`db:demo-reset` supprime les produits dont un SKU commence par `DEMO-` (avec
leurs fichiers) et les recrée. Il exige `NODE_ENV=development` et une base sur
cette machine.

## Stock (`/api/admin/stock`) et notifications

| Route                                           | Rôles                       |
| ----------------------------------------------- | --------------------------- |
| `GET /variants`, `/lookup`, `/movements`        | tous                        |
| `GET /value`                                    | ADMIN                       |
| `POST /receptions`, `/adjustments`, `/returns`  | ADMIN, CATALOG, PREPARATION |
| `GET /api/admin/notifications`, `/unread-count` | tous                        |
| `PATCH …/notifications/:id/read`, `/read-all`   | ADMIN, CATALOG, PREPARATION |

Les trois opérations exigent l'en-tête `Idempotency-Key` (UUID). La même clé
avec le même contenu rend le premier résultat sans rien refaire ; avec un autre
contenu ou un autre compte : 409. Une opération refusée libère sa clé.

**Seul `StockService` (`src/stock/stock.service.ts`) écrit le stock**, dans la
transaction de l'appelant ; un test relit le code source pour le vérifier. Les
ventes passeront par `StockService.apply` avec la raison `SALE`.

Alerte (produit publié, variante active) : « stock bas » quand le stock passe
d'au-dessus du seuil à au seuil ou en dessous ; « rupture » quand il passe à 0 ;
une seule fois chacune, réarmées quand le stock repasse au-dessus du seuil.

## Excel : exports et import

| Route                                                             | Rôles                                       |
| ----------------------------------------------------------------- | ------------------------------------------- |
| `GET /api/admin/exports/catalog`, `/stock`                        | les quatre (prix d'achat et valeur : ADMIN) |
| `GET /api/admin/exports/movements`                                | ADMIN, CATALOG, PREPARATION                 |
| `GET /api/admin/imports`, `/template?familyId=`                   | ADMIN, CATALOG                              |
| `POST /api/admin/imports/preview` (multipart `file`)              | ADMIN, CATALOG                              |
| `POST /api/admin/imports/:id/confirm?updateStock=` (même fichier) | ADMIN, CATALOG                              |
| `GET /api/admin/imports/:id/errors.xlsx`                          | ADMIN, CATALOG (le sien)                    |

Fichiers reçus : `.xlsx` vérifié par son contenu, 5 Mo et 5 000 lignes au
maximum, 60 Mo décompressés au maximum. Avant `exceljs`, l'archive est relue et
reconstruite avec les seules cellules (`src/excel/zip-guard.ts`) : ni formules,
ni liens, ni noms définis, ni cellules fusionnées. Rien n'est écrit sur disque.
À l'export, un texte qui commence par `=`, `+`, `-`, `@`, une tabulation ou un
retour chariot reçoit une apostrophe (retirée à l'import).

Un aperçu vaut 30 minutes, pour son auteur et ce fichier seulement. La
confirmation refait tous les contrôles sous le verrou du catalogue : tout passe
ou rien.

## Recherche (`/api/search`)

L'index Meilisearch `products` (nom réglable par `MEILI_INDEX`) contient un
document par produit visible : publié, vendable, famille et marque actives. Les
tests utilisent `products_test`. Des déclencheurs de la base remplissent la
table `SearchOutbox` dans la transaction de chaque écriture ; l'API la vide
toutes les 5 s et réessaie si Meilisearch ne répond pas, sans jamais bloquer
l'administration. La clé Meilisearch reste dans l'API.

- `GET /api/search` : `q`, `category`, `brand`, `promo`, `inStock`, `priceMin`,
  `priceMax` (dinars), `f.<clé>`, `sort`, `page`, `limit`. Une catégorie
  inconnue répond 404 et une marque inconnue ne renvoie rien, comme
  `/api/products`. Tout autre paramètre est refusé (400).
- `f.<clé>` : seules les caractéristiques filtrables sont acceptées, lues dans
  la catégorie demandée (une même clé peut être un nombre dans une famille et
  un texte dans une autre). Nombres : plage `min-max`, virgule décimale permise.
  Textes et listes : choix séparés par des virgules. Booléens : `true`. Aucun
  texte reçu n'entre tel quel dans un filtre.
- `GET /api/search/suggest?q=` : 2 caractères au moins, 30 appels par minute et
  par IP.
- Meilisearch indisponible : 503 en français, jamais mis en cache.

## Tests de bout en bout

`pnpm test:e2e` démarre lui-même l'API sur une base à lui (`<nom>_e2e`, dérivée de `.env.test`) et un index Meilisearch `products_e2e`. Base, images et index sont recréés à chaque exécution, puis remplis par le seed (catalogue réel, produits de démonstration, alertes de stock). La même garde que `db:dev-reset` s'applique (refus en production et sur une base distante). La base de développement et celle des tests d'intégration (`_test`) ne sont jamais touchées.
