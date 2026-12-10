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
docker compose up -d                                  # base, recherche et Mailpit (e-mails de test : http://localhost:8025)
pnpm --filter api db:migrate
pnpm --filter api admin:create                        # premier administrateur
pnpm dev                                              # API, worker, boutique et admin
```

Ouvrir les adresses avec `localhost`, pas `127.0.0.1` : l'API n'autorise que ces
origines, et les cookies de session en dépendent.

La configuration de l'API est décrite dans [apps/api/README.md](apps/api/README.md).

## Logo

Le fichier source est `assets/logo-la-sirene.png`. Après l'avoir remplacé,
`pnpm logo` régénère les images, favicons et icônes des deux sites.

## Vérifications

```sh
pnpm verify        # lint, types, tests et build, dans cet ordre (Docker lancé)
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
joint à l'exécution. Un conteneur Mailpit (comme en développement) fait partie
des services de ce job : les e2e qui lisent un e-mail (code de confirmation,
mot de passe oublié) en ont besoin, l'API lui envoyant par défaut.

Les actions sont épinglées par commit. Dependabot (`.github/dependabot.yml`)
propose chaque semaine les mises à jour npm et GitHub Actions.

Avant d'envoyer : `pnpm verify`, puis `pnpm test:e2e`.

## Tester depuis un téléphone

Le navigateur (boutique ou admin) ne parle jamais à l'API directement : elle
est relayée par le serveur Next lui-même (`API_INTERNAL_URL`, voir
`src/proxy.ts` et `next.config.ts` de chaque front). Un téléphone n'a donc
besoin de joindre que la boutique ou l'admin, jamais l'API, PostgreSQL ou les
autres services, qui restent sur `127.0.0.1` dans tous les cas.

**Sur le Wi-Fi de confiance du propriétaire (visibilité « Privé » seulement) :**

1. `DEV_LAN=1 pnpm --filter boutique dev` (ou `--filter admin`) : le serveur
   Next écoute alors sur toutes les interfaces (`0.0.0.0`), au lieu de
   `127.0.0.1` par défaut. L'API continue de n'écouter que sur `127.0.0.1` :
   rien à changer dans `apps/api/.env`.
2. Trouver l'adresse IPv4 locale de ce PC (`ipconfig` sous Windows) et ouvrir
   `http://<cette-adresse>:3000` (boutique) ou `:3002` (admin) depuis le
   téléphone, connecté au même Wi-Fi.
3. Le rechargement à chaud (HMR) peut ne pas fonctionner entre deux appareils
   différents (observé : la connexion WebSocket `/_next/hmr` échoue) ;
   recharger la page à la main après une modification.

**Avec le partage de port de VS Code** (utile en HTTPS, ou sans Wi-Fi
partagé) : partager uniquement le port de la boutique ou de l'admin (3000 ou
3002), jamais celui de l'API (3001), en visibilité **Private** seulement.
`DEV_LAN=1` n'est pas nécessaire dans ce cas (VS Code expose le port local
sans que le serveur doive écouter sur `0.0.0.0`).

Pour se connecter à l'admin ou créer une commande depuis le téléphone,
l'origine qu'il affiche (Wi-Fi : `http://<ip-locale>:3002` ; partage de
port : l'adresse `*.devtunnels.ms` fournie) doit figurer dans `ADMIN_ORIGINS`
ou `CORS_ORIGINS` de `apps/api/.env` (plusieurs valeurs séparées par une
virgule) — sinon le contrôle CSRF refuse la requête (403), par construction.

`NODE_ENV=development` doit rester dans `apps/api/.env` : sans HTTPS (Wi-Fi
local, sans TLS), un cookie `Secure` serait refusé par le téléphone. Avec le
partage de port VS Code (HTTPS), le cookie de session reste donc sans
l'attribut `Secure` pendant ce test : décision prise sciemment, documentée
dans le journal, à ne jamais reproduire en production.

## Télémétrie

Le projet n'envoie pas de télémétrie.

- **Next.js** : `NEXT_TELEMETRY_DISABLED=1` dans les scripts des fronts.
- **Prisma** : désactivée dans `apps/api/prisma.config.ts`.
- **Meilisearch** : `MEILI_NO_ANALYTICS` dans `docker-compose.yml` et la CI.

## Production (cloud-native)

`docker-compose.prod.yml` démarre une pile complète, sans état propre à une
instance : Postgres, Meilisearch, Valkey (limitation de débit partagée),
RustFS (stockage S3 des images), Mailpit, une migration à usage unique, deux
répliques de l'API, le processus de tâches de fond, deux répliques de la
boutique, l'administration, et Caddy en répartiteur (TLS automatique par
domaine).

```sh
mkdir -p secrets
# voir secrets/README.md : un fichier par secret, une seule ligne
cp .env.prod.example .env.prod   # puis adapter les domaines
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

Points clés :

- **Stockage** : `STORAGE_DRIVER=s3` bascule `StorageService` sur
  `S3StorageService` (`apps/api/src/media/s3-storage.service.ts`), qui parle
  à RustFS (ou tout S3 compatible) au lieu du disque local. Les images sont
  toujours servies à `/media/<dossier>/<fichier>` : seul ce qu'il y a
  derrière cette adresse change (`apps/api/src/media/register-media.ts`
  bascule entre fichiers statiques et relais dynamique). Migration d'une
  installation existante : lancer `pnpm --filter api run media:migrate-s3`
  une fois (compare par clé, ne retransmet jamais un fichier déjà présent).
- **Limitation de débit** : sans `VALKEY_URL`, le compteur reste en mémoire,
  donc propre à chaque réplique de l'API — correct avec une seule instance
  seulement. Avec `VALKEY_URL` (mis par `docker-compose.prod.yml`), le
  compteur est partagé entre toutes les répliques via
  `@nest-lab/throttler-storage-redis`.
- **Cache de la boutique (ISR Next.js)** : **écart assumé**, documenté ici
  plutôt qu'improvisé. Un cache Next partagé (un « cacheHandler » personnalisé
  posé sur Valkey) n'a pas été posé : son contrat interne (format exact des
  entrées, clés, génération « stale-while-revalidate ») n'est pas assez
  stable d'une version de Next à l'autre pour l'écrire sans risque de
  corruption silencieuse en production, dans le temps disponible pour cette
  session. À la place, `BOUTIQUE_INTERNAL_URLS` (liste d'adresses, une par
  réplique) fait que `CacheInvalidationService` prévient **chacune** des
  répliques après un changement (prix, stock, catégorie, réglages, photos) :
  chaque réplique garde son propre cache ISR, mais toutes se régénèrent au
  même moment. Limite connue : juste après le déploiement d'une nouvelle
  réplique (ou son redémarrage), son cache est froid jusqu'au prochain
  changement ou à la première visite de chaque page.
- **Tâches de fond (pg-boss)** : déjà sûr à plusieurs instances sans rien
  changer — pg-boss verrouille les tâches au niveau de Postgres
  (`SKIP LOCKED`), ce qui reste correct quel que soit le nombre de processus
  `worker` démarrés.
- **Santé** : `/api/health/live` (le processus répond, sans dépendance — sonde
  de redémarrage) et `/api/health/ready` (base, recherche, stockage et,
  si configuré, Valkey — sonde avant de recevoir du trafic). `/api/health`
  reste tel quel (compatibilité).
- **Arrêt propre** : déjà en place (`app.enableShutdownHooks()`), API comme
  processus de tâches de fond — un SIGTERM laisse les requêtes et tâches en
  cours se terminer avant de fermer la base.
- **Journaux** : JSON (pino, `nestjs-pino`), un identifiant de requête par
  appel (en-tête `X-Request-Id`, repris s'il existe déjà), cookies/jetons/mots
  de passe toujours masqués. Niveau : `LOG_LEVEL` (`silent` pendant les tests).
- **`TRUST_PROXY`** : à `true` seulement derrière Caddy/nginx (déjà le cas
  dans `docker-compose.prod.yml`) — sinon un en-tête `X-Forwarded-For` forgé
  tromperait la limitation de débit par IP.
- **Secrets** : toute variable sensible accepte aussi `<NOM>_FILE` (chemin
  d'un fichier, convention Docker/Kubernetes) — voir `secrets/README.md`.
- **Images** : chaque application a son propre `Dockerfile` (construction en
  plusieurs étapes, utilisateur non-root, `HEALTHCHECK`). Boutique et
  administration utilisent la sortie `standalone` de Next.js.
- **CI** : en plus de `pnpm verify`, un travail (`images`) construit les trois
  images et les passe à Trivy (failles hautes/critiques, échoue la CI), puis
  démarre la pile de production (`docker-compose.prod.yml`, secrets fictifs)
  et attend que les sondes `/api/health/ready`, boutique et administration
  répondent, directement (sans Caddy : les domaines ne sont pas publics en
  CI, le HTTPS automatique n'a rien à y faire) ; le `Caddyfile` est seulement
  validé syntaxiquement (`caddy validate`).

Écarts et limites connus (voir aussi ci-dessus) :

- Le relais d'images de la boutique (`/media/[dossier]/[fichier]`) appelle une
  seule instance de l'API (`API_INTERNAL_URL`), pas les deux : en cas de panne
  de cette instance précise, les photos ne s'affichent plus le temps que
  Docker la redémarre, même si la seconde répond. Un répartiteur interne
  dédié réglerait cela ; non fait, pour rester dans le temps imparti.
- `docker-compose.prod.yml` sert à vérifier la pile localement ou sur une
  seule machine ; un vrai déploiement (plusieurs machines, sauvegardes,
  rotation des secrets, domaines réels) reste à concevoir à part.

## À faire avant la mise en ligne

- Remplacer le numéro factice dans `apps/boutique/src/lib/shop.ts`.
