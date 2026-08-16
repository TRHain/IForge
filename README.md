# iForge — AI Builders Lab

**Learn AI by building AI.** iForge is an interactive, gamified AI engineering platform: users learn AI by actually building, running, debugging, and deploying models, agents, and containers inside safe, isolated sandbox environments — not by watching videos.

This app was scaffolded to match the conventions of the sibling `AV_Application_DEV` project in this repo (Vite + React + TypeScript client, Node/Express + TypeScript server), so it can be developed and deployed the same way.

## What's real vs. simulated

Everything in this codebase is written to talk to real infrastructure:

- **Sandboxes / Container Lab** — the server shells out to your local `docker` CLI (no dockerode dependency, no socket permissions beyond having Docker installed). Create, pause, resume, clone, snapshot (`docker commit`), restore, reset, and destroy all map to real container lifecycle operations, with a live terminal over WebSocket and real `docker stats`.
- **Compute environments today** — when Docker is unavailable, iForge uses a clearly labeled local simulation and does not execute terminal commands. These environments are containers, not true VMs. A dedicated PC/hypervisor adapter can be added later behind the same sandbox lifecycle interface.
- **Model Library** — searches the real Hugging Face Hub API and computes real disk/RAM/VRAM estimates and hardware-fit classification against your machine's actually-detected resources (CPU, RAM, disk, GPU via `nvidia-smi` or Apple Silicon detection).
- **Model Workspace / Tutor / Agents** — call a real local [Ollama](https://ollama.com) instance if one is reachable (`OLLAMA_BASE_URL`). If none is connected, every one of these features shows a clearly-labeled **simulated** response instead of pretending to be real — check the `engine` field in API responses or the badges in the UI.
- **AI Fundamentals experiments** (tokenizer, embeddings) — load `@xenova/transformers` directly in the learner's browser from a CDN at runtime and run a real tokenizer / embedding model client-side, no server round-trip.

If you're picking this project up after it was scaffolded in a network-restricted environment: `npm install` and `docker pull` were **not** run during scaffolding (no registry access in that sandbox). Run them yourself — see Setup below.

## Setup

```bash
# from the repo root (IForge_AI_Lab/)
npm run install:all      # installs root, server, and client deps
cp server/.env.example server/.env
# edit server/.env — at minimum set a real AUTH_SECRET
npm run db:migrate
npm run db:seed          # loads learning paths, lessons, achievements, scenarios
npm run dev               # runs server (:4100) and client (:5173) together
```

To reuse an existing EchoWerks Tools login for the first iForge administrator, set `IFORGE_TOOLS_AUTH_USERNAME`, `IFORGE_TOOLS_AUTH_SALT`, and `IFORGE_TOOLS_AUTH_PASSWORD_HASH`. iForge verifies the existing PBKDF2-SHA256 credential once, then stores its own scrypt hash; the plaintext password is never copied into configuration.

Requirements:
- Node.js 20+
- Docker installed and running, for real sandboxes (Container Lab, Red Team Lab, MLOps scenarios). Without it, `DOCKER_ENABLED=1` still works — the sandbox manager automatically falls back to a clearly-labeled simulated engine if the `docker` CLI can't reach a daemon.
- Optional: [Ollama](https://ollama.com) running locally, for real model inference in the Model Workspace, iForge Tutor, and Agent Lab.
- Optional: VMware Fusion with `FUSION_ENABLED=1` and one or more server-approved `.vmx` templates in `FUSION_VM_TEMPLATES_JSON`. Fusion launches are admin-only and use `vmrun`; browser input never supplies a local path or command argument.

## Project structure

```
IForge_AI_Lab/
├── client/                 # Vite + React + TypeScript + Tailwind
│   └── src/
│       ├── components/     # layout, ui primitives, experiments, terminal, workspace, agents, scenarios, tutor
│       ├── pages/           # one file per route, plus pages/labs/* for the six Labs
│       ├── state/           # AuthContext, SystemStatusContext
│       └── lib/              # api client, websocket helper, CDN-loaded transformers.js / xterm.js
└── server/                 # Express + TypeScript + SQLite
    └── src/
        ├── db/               # schema.sql, migrate, seed
        ├── auth/             # scrypt password hashing, signed tokens, middleware
        ├── docker/           # dockerCli.ts (child_process wrapper), sandboxManager.ts, images.ts (whitelist)
        ├── hf/                # Hugging Face Hub search/details, hardware-fit classifier
        ├── runtime/          # Ollama adapter, agent tool loop
        ├── tutor/            # Socratic teaching-hierarchy system prompt
        ├── content/          # learning paths, lessons, achievements, Challenge Engine scenarios
        └── routes/           # one file per API area
```

## Safety architecture

- Every sandbox container runs with `--cap-drop ALL`, `--security-opt no-new-privileges`, explicit `--memory`/`--cpus`/`--pids-limit`, and only ever comes from a small **whitelisted image catalog** (`server/src/docker/images.ts`) — never an arbitrary user-supplied image.
- Sandboxes attach to an isolated Docker network with **no outbound internet access by default** (`SANDBOX_ALLOW_EGRESS_DEFAULT=0`). The nav bar, footer, and Red Team Lab all show a live "Isolated" / "Exposed" badge computed from real sandbox state — see `server/src/util/systemStatus.ts`.
- Red Team Lab scenarios target only fictional, iForge-controlled data (`server/src/runtime/agentTools.ts`) — there is no code path that lets a scenario reach a real external system.
- Every significant action is written to `activity_log` for audit purposes.
- Passwords are hashed with Node's built-in `scrypt` (no native bcrypt dependency to compile); auth tokens are HMAC-signed and expire after 7 days; login/register are rate-limited.
- Model downloads always show disk/compute requirements and require explicit confirmation above a size threshold — nothing downloads silently.

## What's fully built vs. on the roadmap

Fully built: auth, dashboard, Learn AI (guided lessons with real interactive experiments), the iForge Tutor, Model Library + Workspace, Container Lab, AI Fundamentals Lab, AI Engineering Lab, AI Red Team Lab (six named scenarios), Agent Dashboard + Builder, the Challenge Engine (including a Scenario Builder for user-authored challenges), Projects, and XP/Progress/Achievements.

Preview / architecture-only: MLOps Lab (pipeline scenarios are live; dataset/registry/monitoring dashboards are not yet built) and Software Lab (project wizard + sandbox are live; a full Monaco editor, Git integration, and API tester are not yet built). Advanced multi-agent orchestration is scaffolded (`agent_runs`/`agent_events` schema, single-agent tool-calling loop) but true multi-agent coordination is not yet implemented. See the in-app Resources → Roadmap page.
