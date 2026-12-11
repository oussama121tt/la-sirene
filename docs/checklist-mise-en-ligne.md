# Liste des réglages à remplir avant la mise en ligne

À vérifier une fois, juste avant d'ouvrir le site au public. Deux parties :
les variables d'environnement (techniques, par le propriétaire ou son
hébergeur) et les réglages de la boutique (textes et tarifs, dans l'admin,
page Réglages).

## Variables d'environnement — `apps/api`

Obligatoires, sans valeur par défaut (l'API refuse de démarrer sans elles) :

- `DATABASE_URL` — ou `DATABASE_URL_FILE` (secret monté en fichier, jamais
  dans l'environnement du conteneur).
- `MEILI_HOST`, `MEILI_API_KEY` (ou `..._FILE`).
- `CORS_ORIGINS` — l'origine exacte de la boutique en production
  (`https://www.la-sirene.tn`, pas de joker, pas de chemin).
- `ADMIN_ORIGINS` — l'origine exacte de l'admin.
- `MEDIA_PUBLIC_URL` — l'URL publique des photos (S3/CDN en production, pas
  localhost).
- `BOUTIQUE_INTERNAL_URL` — l'adresse interne (réseau privé) de la boutique,
  pour revalider le cache après une modification admin. `BOUTIQUE_INTERNAL_URLS`
  (plusieurs instances) si la boutique tourne sur plus d'une adresse interne.
- `SITE_PUBLIC_URL` — pour les liens dans les e-mails (confirmation,
  réinitialisation de mot de passe, factures).
- `REVALIDATE_SECRET` — à régénérer pour la production, jamais la valeur de
  développement.

À vérifier, avec leur valeur par défaut (correcte en développement, à
contrôler en production) :

- `STORAGE_DRIVER=s3` (pas `local`) et, si oui : `S3_*` (accès, secret,
  bucket, région) — `local` écrit sur le disque du conteneur, perdu à
  chaque redéploiement.
- `NODE_ENV=production`.
- `TRUST_PROXY=1` : nombre de relais de confiance immédiatement devant
  l'API (Caddy seul, même en passant par le relais `/api` de la boutique
  ou de l'admin, qui n'en ajoute pas un autre). Jamais `true` : avec un
  nombre non précisé, l'adresse revendiquée par le client lui-même serait
  crue au lieu de celle, ajoutée plus à droite, que Caddy a réellement
  constatée — les limites de débit par IP deviendraient contournables.
  `TRUST_PROXY=true` sur la boutique et sur l'admin (eux, un seul relais
  possible devant eux) : sans quoi, derrière Caddy, ils retireraient
  l'en-tête avant de le transmettre à l'API.
- `SMTP_HOST`/`SMTP_PORT`/`SMTP_SECURE`/`SMTP_USER`/`SMTP_PASSWORD` (ou
  `..._FILE`) — un vrai serveur d'envoi, pas Mailpit (développement/CI
  seulement). `MAIL_FROM` avec un domaine qui a ses enregistrements SPF/DKIM.
- `VALKEY_URL` (ou `..._FILE`) — sans lui, les limites de débit sont en
  mémoire, **par instance** : à éviter dès qu'il y a plus d'une instance de
  l'API.
- `LOG_LEVEL=info` (pas `debug` en production).
- `SESSION_MAX_AGE_MINUTES`, `SESSION_IDLE_MINUTES`, `THROTTLE_LIMIT`,
  `THROTTLE_TTL_MS`, `USER_THROTTLE_LIMIT`, `ADMIN_IP_THROTTLE_LIMIT`,
  `EMAIL_LIMIT_PER_HOUR`, `EMAIL_LIMIT_PER_ADDRESS_PER_DAY` — valeurs par
  défaut raisonnables, à ajuster seulement si le trafic réel les rend trop
  strictes ou trop larges.

## Variables d'environnement — `apps/boutique` et `apps/admin`

- `NEXT_PUBLIC_API_URL` — l'origine publique de l'API (vue du navigateur).
- `API_INTERNAL_URL` — l'adresse interne de l'API (vue du serveur Next, pour
  le relais SSR).
- `SITE_URL` (boutique) — pour le CSP (nonce par requête, voir
  `middleware.ts`) et les métadonnées SEO (canonique, sitemap).

## Secrets : jamais dans le dépôt

- Rechercher `grep -rn "sk_\|motdepasse\|password.*=.*['\"]"` avant de
  déployer n'est pas suffisant en soi (déjà fait régulièrement pendant la
  session) ; la garantie vient de la règle du projet : aucun `.env` n'est
  commité (`.gitignore`), tout secret passe par `..._FILE` ou la variable
  d'environnement de l'hébergeur.
- `REVALIDATE_SECRET`, les clés S3, le mot de passe SMTP et `MEILI_API_KEY`
  doivent être **différents** de leurs valeurs de développement/CI.

## Réglages de la boutique (admin → Réglages)

À remplir avant l'ouverture, sinon la boutique affiche des champs vides ou
des valeurs de démonstration :

- Nom, téléphone, adresse, horaires d'ouverture.
- Délais de livraison et politique de retour (textes affichés aux clients).
- « À propos » (page boutique).
- Frais de livraison par défaut, franchise (gratuit au-delà de), et par
  gouvernorat si différent du tarif par défaut.
- Montant maximal d'une commande (anti-fraude/anti-erreur).
- Adresse e-mail d'alerte admin (nouvelle commande, etc.).
- Cases « e-mail à l'expédition / à l'annulation / à la réception » :
  décider lesquelles sont actives dès le lancement.
- Bannière et photos de la page d'accueil (`HeroPhotos`, même écran).

## Comptes

- Créer le ou les comptes ADMIN réels, retirer tout compte de
  démonstration (seed) de l'environnement de production — le script de
  réinitialisation (`demo-reset`) refuse déjà de tourner si
  `NODE_ENV=production` (vérifié, testé), mais un compte seedé une fois
  manuellement avant ce garde-fou resterait.

## Documents légaux et contact (étape L, pas encore faite à ce stade)

- CGV, mentions légales, politique de confidentialité, cookies : pages à
  publier avant l'ouverture (voir étape L du plan). Ne pas ouvrir le site
  au public sans elles.

## Une fois tout rempli

- Relire cette liste une seconde fois après le premier déploiement réel
  (certaines valeurs, comme `BOUTIQUE_INTERNAL_URL`, dépendent de
  l'infrastructure choisie et ne sont connues qu'à ce moment).
