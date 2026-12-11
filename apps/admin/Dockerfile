# Image de l'administration (Next.js, sortie autonome). Contexte de
# construction : la racine du monorepo.
#
#   docker build -f apps/admin/Dockerfile -t la-sirene-admin .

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
COPY apps/admin apps/admin
COPY packages packages
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter admin run build

FROM node:25-alpine AS runtime
RUN apk add --no-cache curl
WORKDIR /app
ENV NODE_ENV=production PORT=3002 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
RUN addgroup -S lasirene && adduser -S lasirene -G lasirene
# npm (donc son node-tar) ne sert jamais ici : seul "node server.js" tourne.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
COPY --from=build /app/apps/admin/.next/standalone ./
COPY --from=build /app/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=build /app/apps/admin/public ./apps/admin/public
# Voir apps/boutique/Dockerfile : la sortie "standalone" exclut toujours
# .next/cache, qu'il faut créer et posséder avant de basculer sur
# l'utilisateur non racine, sous peine d'EACCES au cache ISR.
RUN mkdir -p apps/admin/.next/cache && chown -R lasirene:lasirene apps/admin/.next/cache
USER lasirene
EXPOSE 3002
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3002/ || exit 1
CMD ["node", "apps/admin/server.js"]
