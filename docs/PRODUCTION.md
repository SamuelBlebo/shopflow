# Production readiness

### Toolchain

- Node 22
- pnpm 11.22
- Docker uses Node 22 Alpine

Pinned in `package.json` (`"packageManager": "pnpm@11.22.0"`, enforced via Corepack) and the root `.nvmrc` (`22`), so local development, Docker builds, and CI all resolve to the same versions rather than whatever happens to be installed.

## Local setup

```bash
# 1. database + redis
docker compose up -d

# 2. api
cd apps/api
cp .env.example .env
pnpm install
pnpm run migrate
pnpm run seed
pnpm run dev            # http://localhost:4000/v1

# 3. web (new terminal)
cd apps/web
cp .env.example .env.local
pnpm install
pnpm run dev            # http://localhost:3000
```

Confirm the API came up cleanly:

```bash
curl http://localhost:4000/v1/health
curl http://localhost:4000/v1/ready
```

In development, `GET /v1/docs` (Swagger UI) lists every route — useful for seeing the full API surface without reading every controller. It's not mounted when `NODE_ENV=production`.

## Production deployment

Two Dockerfiles (`apps/api/Dockerfile`, `apps/web/Dockerfile`) and `docker-compose.prod.yml` at the repo root, separate from the local-dev `docker-compose.yml` (which stays db+redis only, untouched). Both Dockerfiles build from the **monorepo root** as their context — pnpm workspaces symlink `node_modules` relative to the repo root, so building from inside `apps/api/` or `apps/web/` alone won't resolve correctly.

```bash
# one-time: real secrets, never committed
cp apps/api/.env.example apps/api/.env.production
cp apps/web/.env.example apps/web/.env.production
# edit both — see "Environment variables" below for what each one needs

docker compose -f docker-compose.prod.yml up -d --build
```

This brings up `postgres`, `redis`, `api` (port 4000), and `web` (port 3000). `api` won't start serving until Postgres reports healthy (compose `depends_on: condition: service_healthy`), and the compose file's own healthcheck polls `GET /v1/ready`.

Run migrations against the production database before or right after first bring-up:

```bash
docker compose -f docker-compose.prod.yml exec api node_modules/.bin/prisma migrate deploy
```

Whatever platform actually hosts this (Railway, Fly, a bare VM, etc.) should point its liveness probe at `/v1/health` and its readiness probe at `/v1/ready` — the latter returns HTTP 503 (not just a JSON flag) when Postgres is unreachable, so it works with orchestrators that only look at status codes.

## Environment variables

Every variable is documented inline in `apps/api/.env.example` and `apps/web/.env.example`, grouped into Database / Redis / Auth / Cloudinary / WhatsApp (future) / Deployment. A few worth calling out specifically for a production deploy:

- **`AUTH_DEV_BYPASS`** — must be `false` in production, alongside a real `CLERK_SECRET_KEY`. The dev-bypass path (`X-Dev-User` header trusted as identity) already refuses to run when `NODE_ENV=production`, but don't rely on that alone — set it explicitly.
- **`TOKEN_ENC_KEY`** — the placeholder all-zeros value in `.env.example` must be replaced with a real 32-byte hex key before any real WhatsApp token is stored.
- **`WEB_ORIGIN`** — must be the real deployed web origin; CORS and the realtime gateway both trust exactly this value.
- **`REDIS_URL`** — documented and provisioned, but nothing in the app connects to it yet (WhatsApp ingest is still in-process). Setting it now doesn't do anything until that swap happens.
- **`CLOUDINARY_*`** — reserved; no upload route uses them yet.

## Troubleshooting

**`GET /v1/health` returns `"status": "degraded"`** — the `checks.postgres.status` field will say `"down"`. Check `DATABASE_URL` and that the database is actually reachable from wherever the API container is running (a common miss: `localhost` in `DATABASE_URL` inside a container refers to the container itself, not the host or the `postgres` service — use the service name, e.g. `postgres`, when running under `docker-compose.prod.yml`).

**`GET /v1/ready` returns 503** — same root cause as above; this is the endpoint an orchestrator's readiness probe should be watching, and a 503 here means "don't route traffic to this instance yet," not that the process has crashed.

**Migrations fail on deploy** — `prisma migrate deploy` (not `migrate dev`) is the production-safe command; it applies existing migrations without prompting or generating new ones. If it fails, check the migration history table (`_prisma_migrations`) hasn't drifted from what's checked into `apps/api/prisma/migrations/`.

**A request fails and you need to find it in the logs** — every response includes an `X-Request-Id` header and, for errors, the same value as `traceId` in the JSON body. Every access-log line for that request starts with that same id, so `grep <id>` against the API's logs finds the exact request.

**Nothing shows up at `/v1/docs`** — it's intentionally not mounted when `NODE_ENV=production`.
