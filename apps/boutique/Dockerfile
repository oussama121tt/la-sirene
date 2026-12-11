# Image de la boutique (Next.js, sortie autonome). Contexte de
# construction : la racine du monorepo.
#
#   docker build -f apps/boutique/Dockerfile -t la-sirene-boutique .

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
COPY apps/boutique apps/boutique
COPY packages packages
ARG NEXT_PUBLIC_API_URL
ARG SITE_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    SITE_URL=${SITE_URL} \
    NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter boutique run build

FROM node:25-alpine AS runtime
RUN apk add --no-cache curl
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
RUN addgroup -S lasirene && adduser -S lasirene -G lasirene
# npm (donc son node-tar) ne sert jamais ici : seul "node server.js" tourne.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
COPY --from=build /app/apps/boutique/.next/standalone ./
COPY --from=build /app/apps/boutique/.next/static ./apps/boutique/.next/static
COPY --from=build /app/apps/boutique/public ./apps/boutique/public
# La sortie "standalone" n'inclut jamais .next/cache (exclu volontairement
# par Next.js) : sans ce dossier, créé et possédé par l'utilisateur non
# racine avant de basculer dessus, le cache ISR échoue en silence
# (EACCES) au premier rafraîchissement.
RUN mkdir -p apps/boutique/.next/cache && chown -R lasirene:lasirene apps/boutique/.next/cache
USER lasirene
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/ || exit 1
CMD ["node", "apps/boutique/server.js"]
