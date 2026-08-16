import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { newId } from '../util/id.js';
import { requireAuth } from '../auth/middleware.js';
import { chatCompletion, isOllamaReachable } from '../runtime/ollama.js';
import { buildTutorSystemPrompt, fallbackTutorReply } from '../tutor/systemPrompt.js';
import { xpProgress } from '../util/gamification.js';

export const tutorRouter = Router();
tutorRouter.use(requireAuth);

const messageSchema = z.object({
  sessionKey: z.string().default('default'),
  message: z.string().min(1),
  context: z.object({
    currentLessonTitle: z.string().optional(),
    currentLabKey: z.string().optional(),
    currentProjectName: z.string().optional(),
    recentError: z.string().optional(),
  }).default({}),
});

tutorRouter.get('/history', (req, res) => {
  const sessionKey = (req.query.sessionKey as string) ?? 'default';
  const rows = db.prepare(`SELECT * FROM tutor_messages WHERE user_id = ? AND session_key = ? ORDER BY created_at ASC LIMIT 100`)
    .all(req.user!.sub, sessionKey);
  res.json({ messages: rows });
});

tutorRouter.post('/message', async (req, res) => {
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  const { sessionKey, message, context } = parsed.data;

  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.user!.sub) as any;
  const { levelName } = xpProgress(user.xp);

  db.prepare(`INSERT INTO tutor_messages (id, user_id, session_key, role, content, context_json) VALUES (?, ?, ?, 'user', ?, ?)`)
    .run(newId('tmsg'), req.user!.sub, sessionKey, message, JSON.stringify(context));

  const priorTurns = (db.prepare(`SELECT * FROM tutor_messages WHERE user_id = ? AND session_key = ? AND role = 'tutor'`).all(req.user!.sub, sessionKey) as any[]).length;

  const systemPrompt = buildTutorSystemPrompt({ displayName: user.display_name, levelName, ...context });
  const reachable = await isOllamaReachable();

  let replyText: string;
  let engine: 'ollama' | 'fallback';
  if (reachable) {
    const history = (db.prepare(`SELECT role, content FROM tutor_messages WHERE user_id = ? AND session_key = ? ORDER BY created_at ASC LIMIT 20`)
      .all(req.user!.sub, sessionKey) as { role: string; content: string }[])
      .map((m) => ({ role: (m.role === 'tutor' ? 'assistant' : m.role) as 'user' | 'assistant' | 'system', content: m.content }));
    try {
      const result = await chatCompletion({ model: 'llama3.2', messages: [{ role: 'system', content: systemPrompt }, ...history], temperature: 0.6, num_predict: 300 });
      replyText = result.content;
      engine = 'ollama';
    } catch {
      replyText = fallbackTutorReply(message, { displayName: user.display_name, levelName, ...context }, priorTurns);
      engine = 'fallback';
    }
  } else {
    replyText = fallbackTutorReply(message, { displayName: user.display_name, levelName, ...context }, priorTurns);
    engine = 'fallback';
  }

  db.prepare(`INSERT INTO tutor_messages (id, user_id, session_key, role, content, context_json) VALUES (?, ?, ?, 'tutor', ?, ?)`)
    .run(newId('tmsg'), req.user!.sub, sessionKey, replyText, JSON.stringify({ engine }));

  res.json({ reply: replyText, engine });
});
