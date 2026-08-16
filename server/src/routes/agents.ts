import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { newId } from '../util/id.js';
import { requireAuth } from '../auth/middleware.js';
import { awardXp, logActivity, unlockAchievement } from '../util/gamification.js';
import { runAgent } from '../runtime/agentRunner.js';
import { AGENT_TOOLS } from '../runtime/agentTools.js';

export const agentsRouter = Router();
agentsRouter.use(requireAuth);

agentsRouter.get('/tools', (_req, res) => {
  res.json({ tools: Object.values(AGENT_TOOLS).map((t) => ({ name: t.name, description: t.description })) });
});

agentsRouter.get('/', (req, res) => {
  const rows = db.prepare(`SELECT * FROM agents WHERE user_id = ? ORDER BY updated_at DESC`).all(req.user!.sub) as any[];
  res.json({ agents: rows.map(toPublicAgent) });
});

function toPublicAgent(r: any) {
  return {
    id: r.id, name: r.name, purpose: r.purpose, modelRef: r.model_ref, tools: JSON.parse(r.tools_json),
    permissions: JSON.parse(r.permissions_json), memory: JSON.parse(r.memory_json), objectives: r.objectives,
    guardrails: r.guardrails, status: r.status, uptimeSeconds: r.uptime_seconds, tokenUsage: r.token_usage,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

const agentSchema = z.object({
  name: z.string().min(1).max(80),
  purpose: z.string().min(1),
  modelRef: z.string().min(1),
  tools: z.array(z.string()).default([]),
  permissions: z.record(z.any()).default({}),
  memory: z.record(z.any()).default({}),
  objectives: z.string().min(1),
  guardrails: z.string().default(''),
  projectId: z.string().optional(),
});

agentsRouter.post('/', (req, res) => {
  const parsed = agentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error', message: parsed.error.issues[0]?.message });
  const d = parsed.data;
  const id = newId('agt');
  db.prepare(`
    INSERT INTO agents (id, user_id, project_id, name, purpose, model_ref, tools_json, permissions_json, memory_json, objectives, guardrails, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'idle')
  `).run(id, req.user!.sub, d.projectId ?? null, d.name, d.purpose, d.modelRef, JSON.stringify(d.tools),
    JSON.stringify(d.permissions), JSON.stringify(d.memory), d.objectives, d.guardrails);

  awardXp(req.user!.sub, 60, `Built agent "${d.name}"`, { agentId: id });
  unlockAchievement(req.user!.sub, 'agent-smith');
  logActivity(req.user!.sub, 'agent_created', `Built agent "${d.name}"`, { agentId: id });
  res.status(201).json({ agent: toPublicAgent(db.prepare(`SELECT * FROM agents WHERE id = ?`).get(id)) });
});

agentsRouter.get('/:id', (req, res) => {
  const row = db.prepare(`SELECT * FROM agents WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.sub);
  if (!row) return res.status(404).json({ error: 'not_found' });
  res.json({ agent: toPublicAgent(row) });
});

agentsRouter.put('/:id', (req, res) => {
  const existing = db.prepare(`SELECT * FROM agents WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.sub) as any;
  if (!existing) return res.status(404).json({ error: 'not_found' });
  const parsed = agentSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  const d = { ...toPublicAgent(existing), ...parsed.data };
  db.prepare(`
    UPDATE agents SET name=?, purpose=?, model_ref=?, tools_json=?, permissions_json=?, memory_json=?, objectives=?, guardrails=?, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE id = ?
  `).run(d.name, d.purpose, d.modelRef, JSON.stringify(d.tools ?? []), JSON.stringify(d.permissions ?? {}),
    JSON.stringify(d.memory ?? {}), d.objectives, d.guardrails ?? '', req.params.id);
  res.json({ agent: toPublicAgent(db.prepare(`SELECT * FROM agents WHERE id = ?`).get(req.params.id)) });
});

agentsRouter.post('/:id/clone', (req, res) => {
  const existing = db.prepare(`SELECT * FROM agents WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.sub) as any;
  if (!existing) return res.status(404).json({ error: 'not_found' });
  const id = newId('agt');
  db.prepare(`
    INSERT INTO agents (id, user_id, project_id, name, purpose, model_ref, tools_json, permissions_json, memory_json, objectives, guardrails, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'idle')
  `).run(id, req.user!.sub, existing.project_id, `${existing.name} (clone)`, existing.purpose, existing.model_ref,
    existing.tools_json, existing.permissions_json, existing.memory_json, existing.objectives, existing.guardrails);
  res.status(201).json({ agent: toPublicAgent(db.prepare(`SELECT * FROM agents WHERE id = ?`).get(id)) });
});

agentsRouter.post('/:id/pause', (req, res) => {
  const result = db.prepare(`UPDATE agents SET status = 'paused' WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.sub);
  if (result.changes === 0) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true });
});

agentsRouter.delete('/:id', (req, res) => {
  const result = db.prepare(`DELETE FROM agents WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.sub);
  if (result.changes === 0) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true });
});

agentsRouter.post('/:id/run', async (req, res) => {
  const existing = db.prepare(`SELECT * FROM agents WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.sub);
  if (!existing) return res.status(404).json({ error: 'not_found' });
  try {
    const runId = await runAgent(req.params.id);
    logActivity(req.user!.sub, 'agent_run_completed', `Agent run finished`, { agentId: req.params.id, runId });
    res.json({ runId });
  } catch (err: any) {
    res.status(400).json({ error: 'run_failed', message: err.message });
  }
});

agentsRouter.get('/:id/runs', (req, res) => {
  const runs = db.prepare(`SELECT * FROM agent_runs WHERE agent_id = ? ORDER BY started_at DESC LIMIT 20`).all(req.params.id);
  res.json({ runs });
});

agentsRouter.get('/runs/:runId/events', (req, res) => {
  const events = db.prepare(`SELECT * FROM agent_events WHERE agent_run_id = ? ORDER BY created_at ASC`).all(req.params.runId) as any[];
  res.json({ events: events.map((e) => ({ ...e, payload: JSON.parse(e.payload_json) })) });
});
