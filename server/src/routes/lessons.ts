import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { newId } from '../util/id.js';
import { requireAuth } from '../auth/middleware.js';
import { awardXp, logActivity, unlockAchievement } from '../util/gamification.js';

export const lessonsRouter = Router();
lessonsRouter.use(requireAuth);

lessonsRouter.get('/paths', (_req, res) => {
  const paths = db.prepare(`SELECT * FROM learning_paths ORDER BY order_index ASC`).all();
  res.json({ paths });
});

interface LessonRow {
  id: string; path_key: string; key: string; title: string; summary: string; category: string;
  lab_key: string | null; order_index: number; estimated_minutes: number; xp_reward: number;
  difficulty: string; prerequisites_json: string; content_json: string;
}

lessonsRouter.get('/', (req, res) => {
  const pathKey = req.query.pathKey as string | undefined;
  const rows = (pathKey
    ? db.prepare(`SELECT * FROM lessons WHERE path_key = ? ORDER BY order_index ASC`).all(pathKey)
    : db.prepare(`SELECT * FROM lessons ORDER BY path_key, order_index ASC`).all()) as LessonRow[];

  const progress = db.prepare(`SELECT lesson_id, status, current_step FROM lesson_progress WHERE user_id = ?`).all(req.user!.sub) as
    { lesson_id: string; status: string; current_step: number }[];
  const progressMap = new Map(progress.map((p) => [p.lesson_id, p]));

  const lessons = rows.map((r) => {
    const content = JSON.parse(r.content_json);
    const p = progressMap.get(r.id);
    return {
      id: r.id, key: r.key, pathKey: r.path_key, title: r.title, summary: r.summary, category: r.category,
      labKey: r.lab_key, orderIndex: r.order_index, estimatedMinutes: r.estimated_minutes, xpReward: r.xp_reward,
      difficulty: r.difficulty, prerequisites: JSON.parse(r.prerequisites_json), stub: !!content.stub,
      stepCount: content.steps?.length ?? 0,
      status: p?.status ?? 'not_started', currentStep: p?.current_step ?? 0,
    };
  });
  res.json({ lessons });
});

lessonsRouter.get('/:key', (req, res) => {
  const row = db.prepare(`SELECT * FROM lessons WHERE key = ?`).get(req.params.key) as LessonRow | undefined;
  if (!row) return res.status(404).json({ error: 'not_found' });
  const content = JSON.parse(row.content_json);
  const progress = db.prepare(`SELECT * FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`).get(req.user!.sub, row.id) as
    { status: string; current_step: number; data_json: string } | undefined;

  res.json({
    lesson: {
      id: row.id, key: row.key, pathKey: row.path_key, title: row.title, summary: row.summary, category: row.category,
      labKey: row.lab_key, estimatedMinutes: row.estimated_minutes, xpReward: row.xp_reward, difficulty: row.difficulty,
      prerequisites: JSON.parse(row.prerequisites_json), steps: content.steps, stub: !!content.stub,
    },
    progress: progress ? { status: progress.status, currentStep: progress.current_step, data: JSON.parse(progress.data_json) } : null,
  });
});

const stepSchema = z.object({ step: z.number().int().min(0) });

lessonsRouter.post('/:key/start', (req, res) => {
  const row = db.prepare(`SELECT * FROM lessons WHERE key = ?`).get(req.params.key) as LessonRow | undefined;
  if (!row) return res.status(404).json({ error: 'not_found' });
  const existing = db.prepare(`SELECT id FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`).get(req.user!.sub, row.id);
  if (!existing) {
    db.prepare(`INSERT INTO lesson_progress (id, user_id, lesson_id, status, started_at) VALUES (?, ?, ?, 'in_progress', strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
      .run(newId('lp'), req.user!.sub, row.id);
    logActivity(req.user!.sub, 'lesson_started', `Started lesson "${row.title}"`, { lessonKey: row.key });
  } else {
    db.prepare(`UPDATE lesson_progress SET status = 'in_progress' WHERE user_id = ? AND lesson_id = ?`).run(req.user!.sub, row.id);
  }
  res.json({ ok: true });
});

lessonsRouter.post('/:key/step', (req, res) => {
  const parsed = stepSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  const row = db.prepare(`SELECT * FROM lessons WHERE key = ?`).get(req.params.key) as LessonRow | undefined;
  if (!row) return res.status(404).json({ error: 'not_found' });
  db.prepare(`UPDATE lesson_progress SET current_step = ? WHERE user_id = ? AND lesson_id = ?`).run(parsed.data.step, req.user!.sub, row.id);
  res.json({ ok: true });
});

lessonsRouter.post('/:key/complete', (req, res) => {
  const row = db.prepare(`SELECT * FROM lessons WHERE key = ?`).get(req.params.key) as LessonRow | undefined;
  if (!row) return res.status(404).json({ error: 'not_found' });
  const progress = db.prepare(`SELECT status FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`).get(req.user!.sub, row.id) as { status: string } | undefined;
  if (progress?.status === 'completed') return res.json({ ok: true, alreadyCompleted: true });

  db.prepare(`
    UPDATE lesson_progress SET status = 'completed', completed_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE user_id = ? AND lesson_id = ?
  `).run(req.user!.sub, row.id);
  if (!progress) {
    db.prepare(`INSERT INTO lesson_progress (id, user_id, lesson_id, status, completed_at) VALUES (?, ?, ?, 'completed', strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
      .run(newId('lp'), req.user!.sub, row.id);
  }
  awardXp(req.user!.sub, row.xp_reward, `Completed lesson "${row.title}"`, { lessonKey: row.key });
  if (row.key === 'fund-tokens-tokenization' || row.key === 'fund-embeddings') unlockAchievement(req.user!.sub, 'vector-voyager');
  if (row.key === 'fund-temperature-sampling') unlockAchievement(req.user!.sub, 'prompt-engineer');
  if (row.key === 'builder-semantic-search') unlockAchievement(req.user!.sub, 'rag-builder');
  res.json({ ok: true });
});
