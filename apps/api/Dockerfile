# Build context is the monorepo root (see docker-compose.prod.yml) — pnpm workspaces
# symlink node_modules relative to the repo root, so this can't build from apps/api alone.

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/package.json
RUN pnpm install --frozen-lockfile

FROM base AS build
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/api/node_modules ./apps/api/node_modules
COPY . .
RUN pnpm --filter @shopflow/api exec prisma generate
RUN pnpm --filter @shopflow/api run build

# Keeps the pnpm-symlinked node_modules tree intact rather than trying to prune it by
# hand — bigger than a fully pruned image, but correct-by-construction. A `pnpm deploy`
# based slim variant is a reasonable follow-up once this has been build-tested for real.
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /repo/apps/api/dist ./apps/api/dist
COPY --from=build /repo/apps/api/package.json ./apps/api/package.json
COPY --from=build /repo/apps/api/prisma ./apps/api/prisma

WORKDIR /repo/apps/api
EXPOSE 4000
CMD ["node", "dist/main.js"]
