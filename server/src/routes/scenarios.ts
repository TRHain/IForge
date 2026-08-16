import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { newId } from '../util/id.js';
import { requireAuth } from '../auth/middleware.js';
import { awardXp, logActivity, unlockAchievement } from '../util/gamification.js';
import * as mgr from '../docker/sandboxManager.js';

export const scenariosRouter = Router();
scenariosRouter.use(requireAuth);

interface ScenarioRow {
  id: string; key: string | null; owner_user_id: string | null; title: string; category: string; lab_key: string;
  mission: string; environment_json: string; objectives_json: string; constraints_json: string; hints_json: string;
  success_criteria: string; explanation: string; difficulty: string; xp_reward: number; is_official: number; published: number;
  created_at: string;
}

function toPublic(r: ScenarioRow, includeExplanation = false) {
  return {
    id: r.id, key: r.key, ownerUserId: r.owner_user_id, title: r.title, category: r.category, labKey: r.lab_key,
    mission: r.mission, environment: JSON.parse(r.environment_json), objectives: JSON.parse(r.objectives_json),
    constraints: JSON.parse(r.constraints_json), hints: JSON.parse(r.hints_json), successCriteria: r.success_criteria,
    explanation: includeExplanation ? r.explanation : undefined,
    difficulty: r.difficulty, xpReward: r.xp_reward, isOfficial: !!r.is_official, published: !!r.published,
  };
}

scenariosRouter.get('/', (req, res) => {
  const category = req.query.category as string | undefined;
  let q = `SELECT * FROM scenarios WHERE (is_official = 1 AND published = 1) OR owner_user_id = ?`;
  const params: unknown[] = [req.user!.sub];
  if (category) { q += ` AND category = ?`; params.push(category); }
  q += ` ORDER BY is_official DESC, created_at ASC`;
  const rows = db.prepare(q).all(...params) as ScenarioRow[];

  const attempts = db.prepare(`SELECT scenario_id, status, score FROM scenario_attempts WHERE user_id = ?`).all(req.user!.sub) as
    { scenario_id: string; status: string; score: number | null }[];
  const bestByScenario = new Map<string, { status: string; score: number | null }>();
  for (const a of attempts) {
    const existing = bestByScenario.get(a.scenario_id);
    if (!existing || (a.status === 'completed' && existing.status !== 'completed')) bestByScenario.set(a.scenario_id, a);
  }

  res.json({ scenarios: rows.map((r) => ({ ...toPublic(r), progress: bestByScenario.get(r.id) ?? null })) });
});

scenariosRouter.get('/:id', (req, res) => {
  const row = db.prepare(`SELECT * FROM scenarios WHERE id = ? OR key = ?`).get(req.params.id, req.params.id) as ScenarioRow | undefined;
  if (!row) return res.status(404).json({ error: 'not_found' });
  if (!row.published && row.owner_user_id !== req.user!.sub) return res.status(404).json({ error: 'not_found' });
  const attempts = db.prepare(`SELECT * FROM scenario_attempts WHERE scenario_id = ? AND user_id = ? ORDER BY started_at DESC`).all(row.id, req.user!.sub);
  // Explanation is included even before completion — the client (ScenarioRunner)
  // only reveals it in the UI after the learner marks the attempt complete,
  // so this isn't a spoiler exposed by the list view (toPublic() there omits it).
  res.json({ scenario: toPublic(row, true), attempts });
});

// ── Attempts ─────────────────────────────────────────────────────────

scenariosRouter.post('/:id/start', async (req, res) => {
  const row = db.prepare(`SELECT * FROM scenarios WHERE id = ? OR key = ?`).get(req.params.id, req.params.id) as ScenarioRow | undefined;
  if (!row) return res.status(404).json({ error: 'not_found' });

  let sandbox: mgr.SandboxRow;
  try {
    const env = JSON.parse(row.environment_json) as Record<string, unknown>;
    const imageId = (env.imageId as string) ?? defaultImageForLab(row.lab_key);
    sandbox = await mgr.createSandbox(req.user!.sub, {
      labKey: row.lab_key,
      name: `${row.title} — attempt`,
      imageId,
      allowEgress: false, // Challenge Engine scenarios never get outbound access
    });
  } catch (err: any) {
    return res.status(400).json({ error: 'sandbox_create_failed', message: err.message });
  }

  const attemptId = newId('att');
  db.prepare(`INSERT INTO scenario_attempts (id, scenario_id, user_id, sandbox_id, status) VALUES (?, ?, ?, ?, 'in_progress')`)
    .run(attemptId, row.id, req.user!.sub, sandbox.id);
  logActivity(req.user!.sub, 'scenario_started', `Started scenario "${row.title}"`, { scenarioId: row.id });
  res.status(201).json({ attemptId, sandbox });
});

function defaultImageForLab(labKey: string): string {
  if (labKey === 'red-team-lab') return 'redteam-target';
  if (labKey === 'mlops-lab') return 'python-ai';
  return 'linux-basics';
}

const completeSchema = z.object({ status: z.enum(['completed', 'failed', 'abandoned']), score: z.number().int().min(0).max(100).optional(), notes: z.string().optional() });

scenariosRouter.post('/attempts/:attemptId/complete', (req, res) => {
  const parsed = completeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  const attempt = db.prepare(`SELECT * FROM scenario_attempts WHERE id = ? AND user_id = ?`).get(req.params.attemptId, req.user!.sub) as
    { id: string; scenario_id: string } | undefined;
  if (!attempt) return res.status(404).json({ error: 'not_found' });

  db.prepare(`UPDATE scenario_attempts SET status = ?, score = ?, notes = ?, completed_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`)
    .run(parsed.data.status, parsed.data.score ?? null, parsed.data.notes ?? null, attempt.id);

  if (parsed.data.status === 'completed') {
    const scenario = db.prepare(`SELECT * FROM scenarios WHERE id = ?`).get(attempt.scenario_id) as ScenarioRow;
    awardXp(req.user!.sub, scenario.xp_reward, `Completed scenario "${scenario.title}"`, { scenarioId: scenario.id });
    if (scenario.category === 'red-team') unlockAchievement(req.user!.sub, 'red-team-rookie');
    if (scenario.category === 'mlops') unlockAchievement(req.user!.sub, 'mlops-operator');
  }
  res.json({ ok: true });
});

const hintSchema = z.object({});
scenariosRouter.post('/attempts/:attemptId/hint-used', (req, res) => {
  db.prepare(`UPDATE scenario_attempts SET hints_used = hints_used + 1 WHERE id = ? AND user_id = ?`).run(req.params.attemptId, req.user!.sub);
  res.json({ ok: true });
});

// ── Scenario Builder (user-authored custom scenarios) ─────────────────

const scenarioSchema = z.object({
  title: z.string().min(1).max(120),
  category: z.enum(['red-team', 'mlops', 'containers', 'fundamentals', 'custom']).default('custom'),
  labKey: z.string().min(1),
  mission: z.string().min(1),
  objectives: z.array(z.string().min(1)).min(1),
  constraints: z.array(z.string()).default([]),
  hints: z.array(z.string()).default([]),
  successCriteria: z.string().min(1),
  explanation: z.string().default(''),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  environment: z.record(z.any()).default({}),
  published: z.boolean().default(false),
});

scenariosRouter.get('/mine/list', (req, res) => {
  const rows = db.prepare(`SELECT * FROM scenarios WHERE owner_user_id = ? ORDER BY created_at DESC`).all(req.user!.sub) as ScenarioRow[];
  res.json({ scenarios: rows.map((r) => toPublic(r, true)) });
});

scenariosRouter.post('/mine', (req, res) => {
  const parsed = scenarioSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error', message: parsed.error.issues[0]?.message });
  const id = newId('scn');
  const d = parsed.data;
  db.prepare(`
    INSERT INTO scenarios (id, key, owner_user_id, title, category, lab_key, mission, environment_json, objectives_json, constraints_json, hints_json, success_criteria, explanation, difficulty, xp_reward, is_official, published)
    VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 120, 0, ?)
  `).run(id, req.user!.sub, d.title, d.category, d.labKey, d.mission, JSON.stringify(d.environment),
    JSON.stringify(d.objectives), JSON.stringify(d.constraints), JSON.stringify(d.hints), d.successCriteria,
    d.explanation, d.difficulty, d.published ? 1 : 0);

  awardXp(req.user!.sub, 40, `Authored a custom scenario: "${d.title}"`, { scenarioId: id });
  if (d.published) unlockAchievement(req.user!.sub, 'scenario-author');
  logActivity(req.user!.sub, 'scenario_authored', `Created custom scenario "${d.title}"`, { scenarioId: id });
  const row = db.prepare(`SELECT * FROM scenarios WHERE id = ?`).get(id) as ScenarioRow;
  res.status(201).json({ scenario: toPublic(row, true) });
});

scenariosRouter.put('/mine/:id', (req, res) => {
  const existing = db.prepare(`SELECT * FROM scenarios WHERE id = ? AND owner_user_id = ?`).get(req.params.id, req.user!.sub) as ScenarioRow | undefined;
  if (!existing) return res.status(404).json({ error: 'not_found' });
  const parsed = scenarioSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  const d = { ...toPublic(existing, true), ...parsed.data } as any;
  db.prepare(`
    UPDATE scenarios SET title=?, category=?, lab_key=?, mission=?, environment_json=?, objectives_json=?, constraints_json=?, hints_json=?, success_criteria=?, explanation=?, difficulty=?, published=?, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE id = ?
  `).run(d.title, d.category, d.labKey, d.mission, JSON.stringify(d.environment ?? {}), JSON.stringify(d.objectives ?? []),
    JSON.stringify(d.constraints ?? []), JSON.stringify(d.hints ?? []), d.successCriteria, d.explanation ?? '', d.difficulty,
    d.published ? 1 : 0, req.params.id);
  const row = db.prepare(`SELECT * FROM scenarios WHERE id = ?`).get(req.params.id) as ScenarioRow;
  res.json({ scenario: toPublic(row, true) });
});

scenariosRouter.delete('/mine/:id', (req, res) => {
  const result = db.prepare(`DELETE FROM scenarios WHERE id = ? AND owner_user_id = ?`).run(req.params.id, req.user!.sub);
  if (result.changes === 0) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true });
});
