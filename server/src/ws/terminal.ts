import type { IncomingMessage } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { verifyToken } from '../auth/tokens.js';
import * as mgr from '../docker/sandboxManager.js';
import { spawnExecStream } from '../docker/dockerCli.js';

export function attachTerminalServer(wss: WebSocketServer) {
  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    handleConnection(ws, req).catch((err) => {
      try { ws.send(`\r\n[iforge] terminal error: ${err.message ?? err}\r\n`); ws.close(); } catch { /* noop */ }
    });
  });
}

async function handleConnection(ws: WebSocket, req: IncomingMessage) {
  const url = new URL(req.url ?? '', 'http://localhost');
  const token = url.searchParams.get('token');
  const sandboxId = url.searchParams.get('sandboxId');

  if (!token || !sandboxId) { ws.close(1008, 'missing token or sandboxId'); return; }

  let userId: string;
  try {
    userId = verifyToken(token).sub;
  } catch {
    ws.close(1008, 'invalid token');
    return;
  }

  const sandbox = mgr.getSandbox(sandboxId);
  if (!sandbox || sandbox.user_id !== userId) { ws.close(1008, 'sandbox not found'); return; }

  if (sandbox.engine !== 'docker' || !sandbox.container_name) {
    ws.send('\x1b[33m[iforge] This sandbox is running in simulated mode (Docker was unavailable when it was created) — no real shell is attached.\x1b[0m\r\n$ ');
    ws.on('message', (data) => {
      const text = data.toString();
      ws.send(`${text}\r\n[simulated] command not executed — connect a real Docker engine for a live shell.\r\n$ `);
    });
    return;
  }

  const child = spawnExecStream(sandbox.container_name);

  child.stdout.on('data', (chunk) => { if (ws.readyState === ws.OPEN) ws.send(chunk); });
  child.stderr.on('data', (chunk) => { if (ws.readyState === ws.OPEN) ws.send(chunk); });
  child.on('exit', (code) => {
    if (ws.readyState === ws.OPEN) {
      ws.send(`\r\n\x1b[90m[session ended, code ${code}]\x1b[0m\r\n`);
      ws.close();
    }
  });
  child.on('error', (err) => {
    if (ws.readyState === ws.OPEN) ws.send(`\r\n[iforge] terminal process error: ${err.message}\r\n`);
  });

  ws.on('message', (data) => {
    try { child.stdin.write(data as Buffer); } catch { /* pipe closed */ }
  });
  ws.on('close', () => { try { child.kill(); } catch { /* noop */ } });
}
