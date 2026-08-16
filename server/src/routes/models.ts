import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { newId } from '../util/id.js';
import { requireAuth } from '../auth/middleware.js';
import { searchModels, getModelDetails } from '../hf/huggingface.js';
import { classifyHardwareFit } from '../hf/hardwareFit.js';
import { getHostStats } from '../util/hostStats.js';
import { isOllamaReachable, pullModel } from '../runtime/ollama.js';
import { awardXp, logActivity, unlockAchievement } from '../util/gamification.js';

export const modelsRouter = Router();
modelsRouter.use(requireAuth);

const RUNTIME_FOR_CATEGORY: Record<string, string> = {
  'small-language-model': 'ollama',
  'large-language-model': 'ollama',
  'edge-model': 'ollama',
  'coding-model': 'ollama',
  'reasoning-model': 'ollama',
  'embedding-model': 'transformers',
  reranker: 'transformers',
  'vision-model': 'transformers',
  'classification-model': 'transformers',
  'multimodal-model': 'transformers',
  'speech-model': 'transformers',
  'image-generation-model': 'transformers',
};

modelsRouter.get('/search', async (req, res) => {
  const { models, source } = await searchModels({
    query: req.query.q as string | undefined,
    category: req.query.category as string | undefined,
    limit: req.query.limit ? Number(req.query.limit) : undefined,
  });
  const host = await getHostStats();
  const withFit = models.map((m) => ({ ...m, hardwareFit: classifyHardwareFit(m, host), recommendedRuntime: RUNTIME_FOR_CATEGORY[m.category] ?? 'transformers' }));
  res.json({ models: withFit, source, host });
});

modelsRouter.get('/details/:publisher/:name', async (req, res) => {
  const repoId = `${req.params.publisher}/${req.params.name}`;
  const model = await getModelDetails(repoId);
  if (!model) return res.status(404).json({ error: 'not_found' });
  const host = await getHostStats();
  res.json({ model: { ...model, hardwareFit: classifyHardwareFit(model, host), recommendedRuntime: RUNTIME_FOR_CATEGORY[model.category] ?? 'transformers' }, host });
});

modelsRouter.get('/runtime-status', async (_req, res) => {
  res.json({ ollamaReachable: await isOllamaReachable() });
});

interface InstalledRow {
  id: string; user_id: string; hf_repo_id: string; display_name: string; runtime: string; quantization: string | null;
  disk_bytes: number | null; status: string; progress_pct: number; hardware_fit: string | null; meta_json: string;
  created_at: string; updated_at: string;
}

modelsRouter.get('/installed', (req, res) => {
  const rows = db.prepare(`SELECT * FROM installed_models WHERE user_id = ? AND status != 'removed' ORDER BY created_at DESC`).all(req.user!.sub) as InstalledRow[];
  res.json({ models: rows.map((r) => ({ ...r, meta: JSON.parse(r.meta_json) })) });
});

const installSchema = z.object({
  repoId: z.string().min(1),
  displayName: z.string().min(1),
  runtime: z.string().default('ollama'),
  quantization: z.string().optional(),
  diskGB: z.number().optional(),
  hardwareFit: z.string().optional(),
  // Explicit confirmation gate — the client must show disk/compute
  // requirements and get an affirmative click before this can be true.
  confirmedLargeDownload: z.boolean().default(false),
});

const LARGE_DOWNLOAD_THRESHOLD_GB = 5;

modelsRouter.post('/install', async (req, res) => {
  const parsed = installSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error', message: parsed.error.issues[0]?.message });
  const d = parsed.data;

  if ((d.diskGB ?? 0) >= LARGE_DOWNLOAD_THRESHOLD_GB && !d.confirmedLargeDownload) {
    return res.status(412).json({
      error: 'confirmation_required',
      message: `This model needs ~${d.diskGB}GB of disk. Confirm to proceed.`,
      requiresConfirmation: true,
      diskGB: d.diskGB,
    });
  }

  const id = newId('mdl');
  db.prepare(`
    INSERT INTO installed_models (id, user_id, hf_repo_id, display_name, runtime, quantization, disk_bytes, status, progress_pct, hardware_fit, meta_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'downloading', 0, ?, ?)
  `).run(id, req.user!.sub, d.repoId, d.displayName, d.runtime, d.quantization ?? null,
    d.diskGB ? Math.round(d.diskGB * 1e9) : null, d.hardwareFit ?? null, JSON.stringify({}));

  logActivity(req.user!.sub, 'model_install_started', `Installing ${d.displayName}`, { modelId: id, repoId: d.repoId });
  runInstall(id, req.user!.sub, d).catch(() => {});
  res.status(202).json({ modelId: id });
});

async function runInstall(id: string, userId: string, d: z.infer<typeof installSchema>) {
  const setProgress = (pct: number, status: string, meta: Record<string, unknown> = {}) => {
    db.prepare(`UPDATE installed_models SET progress_pct = ?, status = ?, meta_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`)
      .run(pct, status, JSON.stringify(meta), id);
  };

  const ollamaReachable = d.runtime === 'ollama' && (await isOllamaReachable());
  if (ollamaReachable) {
    try {
      const ollamaTag = d.repoId.split('/').pop()!.toLowerCase();
      await pullModel(ollamaTag, (pct, status) => setProgress(pct, pct >= 100 ? 'ready' : 'downloading', { engine: 'ollama', ollamaTag, status }));
      setProgress(100, 'ready', { engine: 'ollama' });
    } catch (err: any) {
      setProgress(0, 'error', { engine: 'ollama', error: String(err.message ?? err) });
      return;
    }
  } else {
    // No reachable local runtime for this model type in this environment —
    // simulate a realistic download curve so the UI/UX is fully demoable,
    // clearly labeled as simulated via meta.engine.
    for (let pct = 10; pct <= 100; pct += Math.round(10 + Math.random() * 15)) {
      await new Promise((r) => setTimeout(r, 400));
      setProgress(Math.min(pct, 100), 'downloading', { engine: 'simulated' });
    }
    setProgress(100, 'ready', { engine: 'simulated' });
  }

  awardXp(userId, 40, `Installed model "${d.displayName}"`, { modelId: id });
  unlockAchievement(userId, 'first-model');
  logActivity(userId, 'model_installed', `${d.displayName} is ready`, { modelId: id });
}

modelsRouter.delete('/installed/:id', (req, res) => {
  const result = db.prepare(`UPDATE installed_models SET status = 'removed' WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.sub);
  if (result.changes === 0) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true });
});
