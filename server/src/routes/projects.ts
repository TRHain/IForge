import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { newId } from '../util/id.js';
import { requireAuth } from '../auth/middleware.js';
import { awardXp, logActivity } from '../util/gamification.js';

export const projectsRouter = Router();
projectsRouter.use(requireAuth);

projectsRouter.get('/', (req, res) => {
  const rows = db.prepare(`SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC`).all(req.user!.sub) as any[];
  const projects = rows.map((p) => ({
    ...p,
    links: db.prepare(`SELECT * FROM project_links WHERE project_id = ?`).all(p.id),
  }));
  res.json({ projects });
});

const projectSchema = z.object({ name: z.string().min(1).max(120), description: z.string().default('') });

projectsRouter.post('/', (req, res) => {
  const parsed = projectSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  const id = newId('prj');
  db.prepare(`INSERT INTO projects (id, user_id, name, description) VALUES (?, ?, ?, ?)`)
    .run(id, req.user!.sub, parsed.data.name, parsed.data.description);
  awardXp(req.user!.sub, 20, `Created project "${parsed.data.name}"`, { projectId: id });
  logActivity(req.user!.sub, 'project_created', `Created project "${parsed.data.name}"`, { projectId: id });
  res.status(201).json({ project: db.prepare(`SELECT * FROM projects WHERE id = ?`).get(id) });
});

projectsRouter.get('/:id', (req, res) => {
  const project = db.prepare(`SELECT * FROM projects WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.sub);
  if (!project) return res.status(404).json({ error: 'not_found' });
  const links = db.prepare(`SELECT * FROM project_links WHERE project_id = ?`).all(req.params.id);
  res.json({ project, links });
});

const updateSchema = projectSchema.partial().extend({ status: z.enum(['active', 'archived']).optional() });
projectsRouter.put('/:id', (req, res) => {
  const existing = db.prepare(`SELECT * FROM projects WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.sub) as any;
  if (!existing) return res.status(404).json({ error: 'not_found' });
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  const d = { ...existing, ...parsed.data };
  db.prepare(`UPDATE projects SET name=?, description=?, status=?, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`)
    .run(d.name, d.description, d.status, req.params.id);
  res.json({ project: db.prepare(`SELECT * FROM projects WHERE id = ?`).get(req.params.id) });
});

projectsRouter.delete('/:id', (req, res) => {
  const result = db.prepare(`DELETE FROM projects WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.sub);
  if (result.changes === 0) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true });
});

const linkSchema = z.object({ entityType: z.enum(['sandbox', 'model', 'agent', 'snapshot', 'note']), entityId: z.string().min(1), label: z.string().optional() });
projectsRouter.post('/:id/links', (req, res) => {
  const project = db.prepare(`SELECT id FROM projects WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.sub);
  if (!project) return res.status(404).json({ error: 'not_found' });
  const parsed = linkSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  const id = newId('lnk');
  db.prepare(`INSERT INTO project_links (id, project_id, entity_type, entity_id, label) VALUES (?, ?, ?, ?, ?)`)
    .run(id, req.params.id, parsed.data.entityType, parsed.data.entityId, parsed.data.label ?? null);
  res.status(201).json({ link: db.prepare(`SELECT * FROM project_links WHERE id = ?`).get(id) });
});

projectsRouter.delete('/:id/links/:linkId', (req, res) => {
  db.prepare(`DELETE FROM project_links WHERE id = ? AND project_id = ?`).run(req.params.linkId, req.params.id);
  res.json({ ok: true });
});

// Full project export: everything linked, as one JSON document a learner
// can archive, hand to an instructor, or (future) import into another
// iForge instance.
projectsRouter.get('/:id/export', (req, res) => {
  const project = db.prepare(`SELECT * FROM projects WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.sub);
  if (!project) return res.status(404).json({ error: 'not_found' });
  const links = db.prepare(`SELECT * FROM project_links WHERE project_id = ?`).all(req.params.id) as any[];

  const sandboxIds = links.filter((l) => l.entity_type === 'sandbox').map((l) => l.entity_id);
  const agentIds = links.filter((l) => l.entity_type === 'agent').map((l) => l.entity_id);

  const sandboxes = sandboxIds.map((id) => db.prepare(`SELECT * FROM sandboxes WHERE id = ?`).get(id)).filter(Boolean);
  const agents = agentIds.map((id) => db.prepare(`SELECT * FROM agents WHERE id = ?`).get(id)).filter(Boolean);
  const snapshots = sandboxIds.flatMap((id) => db.prepare(`SELECT * FROM snapshots WHERE sandbox_id = ?`).all(id));

  res.setHeader('Content-Disposition', `attachment; filename="${(project as any).name.replace(/\W+/g, '-')}.iforge-project.json"`);
  res.json({ exportedAt: new Date().toISOString(), project, links, sandboxes, agents, snapshots });
});
