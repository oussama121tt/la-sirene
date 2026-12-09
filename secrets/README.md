# Secrets de production

Ce dossier est ignoré par Git (voir `.gitignore`). Chaque fichier contient
**une seule ligne**, le secret lui-même, sans guillemets ni retour à la ligne
final superflu. `docker-compose.prod.yml` les monte en secrets Docker, lus
par l'API via les variables `*_FILE` (voir `apps/api/src/config/env.validation.ts`).

Fichiers attendus avant `docker compose -f docker-compose.prod.yml up` :

- `database_url` — `postgresql://<user>:<mot de passe>@postgres:5432/<base>`
- `postgres_password` — le mot de passe seul (utilisé aussi par le service `postgres`)
- `meili_master_key` — au moins 16 caractères
- `s3_secret_access_key` — au moins 8 caractères (MinIO)
- `revalidate_secret` — au moins 32 caractères aléatoires

Exemple pour en générer un :

```sh
openssl rand -hex 32 > secrets/revalidate_secret
```

Ne jamais committer ce dossier rempli, ni coller un secret dans
`.env.prod` ou dans une variable d'environnement en clair.
