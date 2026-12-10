# Revue OWASP — routes du sprint 4

Revue manuelle des routes ajoutées ou changées au sprint 4 : comptes clients
(e-mail et mot de passe), avis clients, commandes et codes promo côté admin,
sécurité de l'admin (mot de passe, CSP), tâches en échec. Organisée par
catégorie OWASP Top 10 pertinente. Les points déjà couverts ailleurs dans le
code (hors sprint 4) sont mentionnés brièvement pour le contexte, pas
réexaminés en détail.

## A01 — Contrôle d'accès

- **Chaîne de gardes globale** (`app.module.ts`) : `IpThrottleGuard` →
  `CsrfGuard` → `AdminAuthGuard` → `UserThrottleGuard` → `RolesGuard`,
  appliquée à toute requête. Un contrôleur doit explicitement s'exempter de
  l'authentification admin (`@Public()`) ; le client (côté boutique) a son
  propre garde (`CustomerAuthGuard`), posé par méthode, jamais par défaut.
- **`AccountController`** est `@Public()` au niveau de la classe (il n'a pas
  de session admin), mais **chaque** méthode qui touche des données d'un
  client (`me`, `password`, `email`, `addresses/*`, `wishlist/*`,
  `orders/*`, suppression de compte) porte explicitement
  `@UseGuards(CustomerAuthGuard)` — vérifié méthode par méthode, aucune
  omission. Les clés (`customerId`) viennent du jeton de session, jamais du
  corps de la requête : une adresse ou un avis d'un autre client renvoie
  404 (« introuvable »), pas 403 — pas de confirmation qu'une ressource
  d'autrui existe (vu dans `reviews.service.ts:update`, même motif que le
  reste du code).
- **Avis clients** : créer/modifier exige une session client
  (`CustomerAuthGuard`), un avis par client et par produit (contrainte
  `@@unique` en base, pas seulement côté application). Modération
  (`admin/reviews`) réservée à ADMIN/EMPLOYE.
- **Codes promo et commandes admin** : `@Roles('ADMIN', 'EMPLOYE')`,
  conforme à la règle du projet (toute l'équipe à égalité, pas de rôle
  SUPPORT). Rien n'est réservé au seul ADMIN excepté ce qui doit l'être :
  mot de passe admin (son propre compte), réglages, tâches en échec.
- **Tâches en échec** (`admin/jobs/failed*`) : `@Roles('ADMIN')` sur tout
  le contrôleur — l'EMPLOYE n'a pas à voir les détails d'infrastructure.
  Testé explicitement (403 pour EMPLOYE, 401 sans session).

## A02 — Défaillances cryptographiques

- Mots de passe (admin et client) : argon2id, même paramétrage que le
  reste du projet (rien de nouveau au sprint 4, réutilisé tel quel).
- Codes de confirmation (6 chiffres) et jetons de réinitialisation : hachés
  avant stockage (`hashLowEntropy`/`sha256`, `comparaison à temps
  constant` via `safeEqualLowEntropy`) — jamais le code ou le jeton en
  clair en base, exactement comme le compte client déjà en place avant ce
  sprint. Le jeton de réinitialisation (32 octets aléatoires) est assez
  long pour ne pas être deviné en 30 minutes (durée de vie) même face à un
  essai par seconde illimité.

## A03 — Injection

- Toutes les requêtes Prisma du sprint (coupons, avis, commandes,
  comptes, tâches en échec) utilisent soit le client Prisma typé, soit
  `$queryRaw`/`$queryRawUnsafe` **avec des templates littéraux taggés**
  (jamais de concaténation de chaîne) — vérifié dans
  `failed-jobs.controller.ts` (nouveau ce sprint) : les paramètres
  (`DEAD_LETTER`, `id`, `take`) passent par les emplacements `${...}` du
  tag `Prisma.sql`/`$queryRaw`, donc paramétrés côté driver, jamais
  interpolés dans le texte SQL.
- DTO en liste blanche (`ValidationPipe({ whitelist: true,
  forbidNonWhitelisted: true })`, global, hérité) : un champ non déclaré
  dans un DTO du sprint est rejeté (400), jamais silencieusement ignoré ou
  transmis à Prisma.

## A04 — Conception non sécurisée

- **Bug trouvé et corrigé ce sprint** : `coupons.dto.ts` validait un champ
  optionnel (`minSubtotal`, dates, plafond d'utilisations) même quand il
  valait explicitement `null` — ce que le formulaire admin envoie
  systématiquement pour un champ laissé vide. `@IsMoney()`/`@IsISO8601()`
  refusent `null`, alors que le service (`coupons.service.ts`) traite déjà
  `null` comme « non défini ». Un code promo sans minimum ni plafond ne
  pouvait jamais être créé depuis l'admin. Corrigé (voir
  `docs/journal-session.md`) ; test e2e ajouté (aucun test ne couvrait ce
  cas avant).
- Changement de mot de passe admin, en deux étapes (code envoyé après
  re-vérification du mot de passe actuel, codes à 6 chiffres limités à 5
  essais et 10 minutes) : conçu pour qu'un attaquant en session (poste
  laissé ouvert) ne puisse pas changer le mot de passe sans connaître
  l'ancien, et pour qu'un code intercepté expire vite.

## A05 — Mauvaise configuration de sécurité

- CSP de la boutique durcie ce sprint : nonce par requête, plus de
  `unsafe-inline` pour les scripts (`style-src` le garde, volontairement,
  pour le CSS inline de Next — hors du périmètre demandé). Vérifié avec un
  vrai build de production que le nonce du middleware et celui que Next
  pose sur ses propres scripts correspondent.
- Admin : pas de CSP figurant dans cette revue (hors périmètre du sprint 4
  — à vérifier à l'étape N si elle ne l'a pas été avant).
- Aucun secret (clé, mot de passe, jeton) ajouté en dur dans le dépôt ce
  sprint — recherché explicitement (`ADMIN_ORIGINS`, URL de réinitialisation,
  etc. viennent tous de variables d'environnement validées par
  `env.validation.ts`).

## A07 — Identification et authentification défaillantes

- Verrouillage après échecs répétés (`failedLoginCount`/`lockedUntil`),
  déjà en place pour l'admin et le client, réutilisé par les nouveaux
  points d'entrée (`password/code`, `password`) sans le dupliquer dans un
  nouveau mécanisme.
- Mot de passe oublié (admin et client) : même réponse (204, pas de corps)
  que l'adresse existe ou non — pas d'énumération des comptes par cette
  voie. Sessions révoquées après une réinitialisation réussie.
- `@Strict()` (5 requêtes/minute/IP) sur tous les points d'entrée coûteux
  en e-mail ou en essai de mot de passe (login, codes, mot de passe
  oublié/réinitialisation, côté admin et côté client) ; les autres routes
  restent couvertes par le plafond global par défaut (`THROTTLE_LIMIT`),
  suffisant pour des actions déjà protégées par une session (ex. laisser
  un avis, créer un code promo).

## A09 — Carence de journalisation et de surveillance

- Les actions sensibles admin (changement de mot de passe, réinitialisation,
  création/modification de code promo, statut de commande) écrivent dans
  le journal d'audit (`writeAudit`), sans donnée personnelle superflue.
- Nouvel écran « Tâches en échec » : expose le nom de la tâche et le
  message d'erreur, **jamais** la charge brute de la tâche (qui peut
  porter une adresse e-mail ou un numéro de commande) — seules ses clés
  techniques sont montrées en détail, pas ses valeurs (`dataKeysOf`,
  liste blanche inversée `DATA_FIELDS`).

## Points laissés ouverts (hors périmètre immédiat, à surveiller)

- Pas de CSP sur l'admin (seule la boutique a été durcie ce sprint).
- Pas de verrou de taux dédié (au-delà du plafond global) sur la création
  d'avis ou de code promo — jugé suffisant car ces actions exigent déjà
  une session (client ou admin authentifié), contrairement aux formulaires
  anonymes (contact, inscription) qui ont leur propre anti-spam.
- Revue limitée au code ajouté/modifié ce sprint ; le reste de l'API
  (catalogue, panier, commande invité) a déjà été revu lors des sprints
  précédents et n'a pas été réexaminé ici.
