# Image de l'API (et, avec la même image, le processus de tâches de fond,
# et la migration ponctuelle : voir docker-compose.prod.yml). Contexte de
# construction : la racine du monorepo (pnpm-lock.yaml y est).
#
#   docker build -f apps/api/Dockerfile -t la-sirene-api .

FROM node:25-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/boutique/package.json apps/boutique/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/format/package.json packages/format/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY apps/api apps/api
COPY packages packages
RUN pnpm --filter api run build

# Une image à part, pour la migration (garde le CLI Prisma et le schéma) :
# docker-compose.prod.yml l'exécute une fois, avant de démarrer l'API.
FROM build AS migrate
WORKDIR /app/apps/api
# DATABASE_URL_FILE (secret Docker) : ici, rien ne lance le bootstrap Nest
# qui le résout d'habitude (voir src/config/env.validation.ts) — le lire
# soi-même avant d'appeler Prisma.
CMD ["sh", "-c", "export DATABASE_URL=\"$(cat \"$DATABASE_URL_FILE\")\" && pnpm exec prisma migrate deploy"]

# Dépendances de production seulement, dans un dossier à part. Les autres
# package.json du dépôt sont nécessaires à pnpm pour reconnaître l'espace de
# travail (même « --filter api », sans eux l'installation est refusée).
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/boutique/package.json apps/boutique/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/format/package.json packages/format/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN pnpm install --frozen-lockfile --prod --filter api

FROM node:25-alpine AS runtime
RUN apk add --no-cache curl
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S lasirene && adduser -S lasirene -G lasirene
# npm (donc son node-tar) ne sert jamais ici : seul "node apps/api/dist/main.js"
# (ou worker.js) tourne. On l'enlève plutôt que d'attendre un correctif de
# l'image de base.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
# dist reste sous apps/api/ (pas aplati à la racine) : pnpm installe les
# dépendances propres à l'API dans apps/api/node_modules, pas à la racine, et
# la résolution de modules de Node remonte depuis le dossier de main.js — il
# faut donc qu'apps/api/node_modules soit un ancêtre de dist/main.js.
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/apps/api/node_modules ./apps/api/node_modules
USER lasirene
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT:-3001}/api/health/live" || exit 1
CMD ["node", "apps/api/dist/main.js"]
