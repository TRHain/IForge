# iForge — AI Builders Lab

**Learn AI by building AI.** iForge is an interactive, gamified AI engineering platform for building, running, debugging, and deploying models, agents, and containers inside controlled sandbox environments.

## Architecture

- React + TypeScript + Vite client
- Node.js + Express + TypeScript API
- SQLite persistence
- Docker-backed sandbox orchestration with a simulated fallback
- Hugging Face model discovery and hardware-fit analysis
- Optional local Ollama inference
- WebSocket terminal and live container statistics
- AI fundamentals, engineering, red-team, MLOps, container and software labs
- Tutor, projects, challenges, progress, XP and achievements

## Production fixes

The production deployment now serves the compiled Vite frontend from the Express server and preserves SPA routing. The server build also copies `src/db/schema.sql` into `dist/db/schema.sql`, fixing the database migration failure that occurred when running compiled code.

A multi-stage `Dockerfile`, `docker-compose.yml`, persistent SQLite volume and container healthcheck are included.

## Development

```bash
npm run install:all
cp server/.env.example server/.env
npm run db:migrate
npm run db:seed
npm run dev
```

Requires Node.js 20+. Docker and Ollama are optional; unavailable infrastructure should fall back to clearly labeled simulated behavior.

## Production

See `PRODUCTION.md`.

## Security

iForge is intended for legitimate AI engineering, education and authorized security labs. Sandbox resource limits, isolation, image whitelisting, action logging and explicit user authorization should remain core design requirements. Do not expose a Docker socket directly to a public-facing web container.