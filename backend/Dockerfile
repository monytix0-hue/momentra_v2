# Momentra Node runtime — API + all TypeScript workers (Dokploy / Compose).
# Build context MUST be backend/ (parent of api/ and workers/).
#
#   docker build -f Dockerfile -t momentra-node .
#   docker run ... momentra-node                          # API
#   docker run ... momentra-node npm run worker:outbox    # worker

FROM node:22-alpine AS build
WORKDIR /app

COPY api/package.json api/package-lock.json ./api/
WORKDIR /app/api
RUN npm ci

COPY api/ ./
COPY workers/ ../workers/
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app

COPY api/package.json api/package-lock.json ./api/
WORKDIR /app/api
# Production deps include tsx (runtime dependency in package.json)
RUN npm ci --omit=dev

COPY --from=build /app/api/dist ./dist
COPY api/src ./src
COPY api/scripts ./scripts
COPY api/tsconfig.json ./tsconfig.json
COPY workers/ ../workers/

ENV NODE_ENV=production
ENV PORT=3000
# Workers run via tsx from /app/workers/* and resolve deps from the API package.
ENV NODE_PATH=/app/api/node_modules
EXPOSE 3000

# Workers resolve ../../../.env → /app/.env; Dokploy injects real env vars either way.
WORKDIR /app/api

CMD ["node", "dist/index.js"]
