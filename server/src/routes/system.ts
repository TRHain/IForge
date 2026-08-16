import { Router } from 'express';
import { z } from 'zod';
import { getSystemStatus } from '../util/systemStatus.js';
import { getHostStats } from '../util/hostStats.js';
import { requireAuth, requireRole } from '../auth/middleware.js';
import { getFusionStatus, startFusionInstance } from '../fusion/fusionManager.js';
import { rateLimit } from '../util/rateLimit.js';

export const systemRouter = Router();

systemRouter.get('/status', async (_req, res) => {
  res.json(await getSystemStatus());
});

systemRouter.get('/host-stats', async (_req, res) => {
  res.json(await getHostStats());
});

systemRouter.get('/fusion', requireAuth, async (_req, res) => {
  res.json(await getFusionStatus());
});

const fusionStartLimit = rateLimit({ windowMs: 60_000, max: 3 });
const fusionStartSchema = z.object({ templateId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/) });

systemRouter.post('/fusion/start', requireAuth, requireRole('admin'), fusionStartLimit, async (req, res, next) => {
  const parsed = fusionStartSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error', message: 'Choose a configured VM template.' });
  try {
    const result = await startFusionInstance(parsed.data.templateId);
    res.status(result.alreadyRunning ? 200 : 201).json({ ok: true, ...result });
  } catch (error) {
    next(error);
  }
});
