import type { IncomingMessage } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { verifyToken } from '../auth/tokens.js';
import * as mgr from '../docker/sandboxManager.js';

const POLL_MS = 2000;

export function attachStatsServer(wss: WebSocketServer) {
  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    handleConnection(ws, req).catch(() => { try { ws.close(); } catch { /* noop */ } });
  });
}

async function handleConnection(ws: WebSocket, req: IncomingMessage) {
  const url = new URL(req.url ?? '', 'http://localhost');
  const token = url.searchParams.get('token');
  const sandboxId = url.searchParams.get('sandboxId');
  if (!token || !sandboxId) { ws.close(1008, 'missing token or sandboxId'); return; }

  let userId: string;
  try { userId = verifyToken(token).sub; } catch { ws.close(1008, 'invalid token'); return; }

  const sandbox = mgr.getSandbox(sandboxId);
  if (!sandbox || sandbox.user_id !== userId) { ws.close(1008, 'sandbox not found'); return; }

  let alive = true;
  ws.on('close', () => { alive = false; });

  while (alive && ws.readyState === ws.OPEN) {
    const fresh = mgr.getSandbox(sandboxId);
    if (!fresh) break;
    const stats = await mgr.liveStats(fresh).catch(() => null);
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify({ status: fresh.status, engine: fresh.engine, stats }));
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}
