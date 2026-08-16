import express from 'express';
import cors from 'cors';
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { config } from './config.js';
import { runMigrations } from './db/client.js';

import { authRouter } from './routes/auth.js';
import { dashboardRouter } from './routes/dashboard.js';
import { labsRouter } from './routes/labs.js';
import { sandboxesRouter } from './routes/sandboxes.js';
import { lessonsRouter } from './routes/lessons.js';
import { scenariosRouter } from './routes/scenarios.js';
import { modelsRouter } from './routes/models.js';
import { workspaceRouter } from './routes/workspace.js';
import { agentsRouter } from './routes/agents.js';
import { projectsRouter } from './routes/projects.js';
import { systemRouter } from './routes/system.js';
import { tutorRouter } from './routes/tutor.js';

import { attachTerminalServer } from './ws/terminal.js';
import { attachStatsServer } from './ws/stats.js';
import { dockerEngineAvailable } from './docker/sandboxManager.js';

runMigrations();

const app = express();
app.use(cors({ origin: config.clientOrigin, credentials: true }));
app.use(express.json({ limit: '2mb' }));

// Baseline security headers (kept dependency-free rather than pulling in
// helmet for a handful of headers — see ARCHITECTURE.md if you want the
// fuller helmet policy set later).
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'iforge-server', time: new Date().toISOString() }));

app.use('/api/auth', authRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/labs', labsRouter);
app.use('/api/sandboxes', sandboxesRouter);
app.use('/api/lessons', lessonsRouter);
app.use('/api/scenarios', scenariosRouter);
app.use('/api/models', modelsRouter);
app.use('/api/workspace', workspaceRouter);
app.use('/api/agents', agentsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/system', systemRouter);
app.use('/api/tutor', tutorRouter);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[iforge] unhandled error:', err);
  res.status(500).json({ error: 'internal_error', message: 'Something went wrong on the server.' });
});

const server = http.createServer(app);

const terminalWss = new WebSocketServer({ noServer: true });
const statsWss = new WebSocketServer({ noServer: true });
attachTerminalServer(terminalWss);
attachStatsServer(statsWss);

server.on('upgrade', (req, socket, head) => {
  const { pathname } = new URL(req.url ?? '', 'http://localhost');
  if (pathname === '/ws/terminal') {
    terminalWss.handleUpgrade(req, socket, head, (ws) => terminalWss.emit('connection', ws, req));
  } else if (pathname === '/ws/stats') {
    statsWss.handleUpgrade(req, socket, head, (ws) => statsWss.emit('connection', ws, req));
  } else {
    socket.destroy();
  }
});

server.listen(config.port, async () => {
  const dockerLive = await dockerEngineAvailable();
  console.log(`[iforge] server listening on :${config.port}`);
  console.log(`[iforge] Docker sandbox engine: ${dockerLive ? 'LIVE (real containers)' : 'MOCK (Docker unavailable — simulated sandboxes)'}`);
});
