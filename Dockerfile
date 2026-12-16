# Momentra API (+ workers sources) — Dokploy Application default build.
# Context: repository root (.)
# File: Dockerfile
#
# Compose full stack still uses: backend/deploy/dokploy/docker-compose.yml
#   which builds backend/Dockerfile with context backend/

FROM node:22-alpine AS build
WORKDIR /app

COPY backend/api/package.json backend/api/package-lock.json ./api/
WORKDIR /app/api
RUN npm ci

COPY backend/api/ ./
COPY backend/workers/ ../workers/
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app

COPY backend/api/package.json backend/api/package-lock.json ./api/
WORKDIR /app/api
RUN npm ci --omit=dev

COPY --from=build /app/api/dist ./dist
COPY backend/api/src ./src
COPY backend/api/scripts ./scripts
COPY backend/api/tsconfig.json ./tsconfig.json
COPY backend/workers/ ../workers/

ENV NODE_ENV=production
ENV PORT=3000
ENV NODE_PATH=/app/api/node_modules
EXPOSE 3000

WORKDIR /app/api

CMD ["node", "dist/index.js"]
