# syntax=docker/dockerfile:1
# -----------------------------------------------------------------------------
# Imagen de la app Next.js (output: 'standalone'). Contexto de build: raíz del repo.
#   docker build -f apps/web/Dockerfile --build-arg APP_ENV=qa -t vooxell-web .
# -----------------------------------------------------------------------------
ARG NODE_VERSION=22.17.1

FROM node:${NODE_VERSION}-bookworm-slim AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY packages/ui-kit/package.json packages/ui-kit/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund

FROM deps AS build
ARG APP_ENV=production
ENV APP_ENV=${APP_ENV} \
    NEXT_TELEMETRY_DISABLED=1
COPY . .
# 1) Compila el kit (Vite, modo librería)  2) La app lo consume desde dist/ vía workspace
RUN npm run build:kit && npm run build --workspace @vooxell/web

FROM node:${NODE_VERSION}-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs nextjs

# El standalone respeta la estructura del monorepo (outputFileTracingRoot = raíz)
COPY --from=build --chown=nextjs:nodejs /repo/apps/web/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=nextjs:nodejs /repo/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "apps/web/server.js"]
