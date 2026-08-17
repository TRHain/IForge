# iForge Production Notes

## Fixed in this revision

- Production Express server serves the compiled Vite client from `client/dist`.
- SPA routes fall back to `index.html` while `/api` and `/ws` remain reserved for backend/WebSocket traffic.
- `server/src/db/schema.sql` is copied into `server/dist/db/schema.sql` during build so database startup migrations work after TypeScript compilation.
- Added multi-stage Dockerfile, Compose file, healthcheck, persistent SQLite volume and production environment wiring.

## Recommended deployment

Keep iForge private or authentication-gated. Reverse proxy a path or subdomain to container port 4100 with WebSocket upgrade enabled for `/ws/*`.

Do not publish Docker socket access to the application container. If real sandbox orchestration is enabled later, use a deliberately isolated worker architecture rather than mounting `/var/run/docker.sock` into the public web container.

## First deployment

1. Create `.env` beside `docker-compose.yml` with a strong `AUTH_SECRET`.
2. Set `CLIENT_ORIGIN` to the actual public iForge origin.
3. Run `docker compose build --no-cache`.
4. Run `docker compose up -d`.
5. Check `docker compose ps`.
6. Verify `/api/health` through the reverse proxy.
7. Register/login and verify one simulated sandbox before enabling real Docker orchestration.
