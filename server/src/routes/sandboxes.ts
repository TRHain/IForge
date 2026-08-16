import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth/middleware.js';
import * as mgr from '../docker/sandboxManager.js';
import { SANDBOX_IMAGES } from '../docker/images.js';
import * as cli from '../docker/dockerCli.js';
import { db } from '../db/client.js';
import { awardXp, unlockAchievement } from '../util/gamification.js';

export const sandboxesRouter = Router();
sandboxesRouter.use(requireAuth);

sandboxesRouter.get('/images', (req, res) => {
  const labKey = req.query.labKey as string | undefined;
  const images = labKey ? SANDBOX_IMAGES.filter((i) => i.labs.includes(labKey)) : SANDBOX_IMAGES;
  res.json({ images });
});

sandboxesRouter.get('/', (req, res) => {
  const labKey = req.query.labKey as string | undefined;
  const sandboxes = mgr.listSandboxes(req.user!.sub, { labKey });
  res.json({ sandboxes });
});

const createSchema = z.object({
  labKey: z.string().min(1),
  name: z.string().min(1).max(100),
  imageId: z.string().min(1),
  projectId: z.string().optional(),
  allowEgress: z.boolean().optional(),
});

sandboxesRouter.post('/', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error', message: parsed.error.issues[0]?.message });
  try {
    const sandbox = await mgr.createSandbox(req.user!.sub, parsed.data);
    awardXp(req.user!.sub, 15, 'Created a sandbox environment', { sandboxId: sandbox.id });
    res.status(201).json({ sandbox });
  } catch (err: any) {
    res.status(400).json({ error: 'sandbox_create_failed', message: err.message });
  }
});

sandboxesRouter.get('/:id', (req, res) => {
  const sandbox = mgr.getSandbox(req.params.id);
  if (!sandbox || sandbox.user_id !== req.user!.sub) return res.status(404).json({ error: 'not_found' });
  res.json({ sandbox });
});

sandboxesRouter.post('/:id/pause', async (req, res) => {
  try {
    await mgr.pauseSandbox(req.user!.sub, req.params.id);
    res.json({ sandbox: mgr.getSandbox(req.params.id) });
  } catch (err: any) {
    res.status(400).json({ error: 'action_failed', message: err.message });
  }
});

sandboxesRouter.post('/:id/resume', async (req, res) => {
  try {
    await mgr.resumeSandbox(req.user!.sub, req.params.id);
    unlockAchievement(req.user!.sub, 'container-wrangler');
    res.json({ sandbox: mgr.getSandbox(req.params.id) });
  } catch (err: any) {
    res.status(400).json({ error: 'action_failed', message: err.message });
  }
});

sandboxesRouter.post('/:id/reset', async (req, res) => {
  try {
    await mgr.resetSandbox(req.user!.sub, req.params.id);
    res.json({ sandbox: mgr.getSandbox(req.params.id) });
  } catch (err: any) {
    res.status(400).json({ error: 'action_failed', message: err.message });
  }
});

const cloneSchema = z.object({ name: z.string().min(1).max(100) });
sandboxesRouter.post('/:id/clone', async (req, res) => {
  const parsed = cloneSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  try {
    const clone = await mgr.cloneSandbox(req.user!.sub, req.params.id, parsed.data.name);
    awardXp(req.user!.sub, 10, 'Cloned a sandbox environment', { sandboxId: clone.id });
    res.status(201).json({ sandbox: clone });
  } catch (err: any) {
    res.status(400).json({ error: 'action_failed', message: err.message });
  }
});

sandboxesRouter.delete('/:id', async (req, res) => {
  try {
    await mgr.destroySandbox(req.user!.sub, req.params.id);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(400).json({ error: 'action_failed', message: err.message });
  }
});

sandboxesRouter.get('/:id/stats', async (req, res) => {
  const sandbox = mgr.getSandbox(req.params.id);
  if (!sandbox || sandbox.user_id !== req.user!.sub) return res.status(404).json({ error: 'not_found' });
  const stats = await mgr.liveStats(sandbox);
  res.json({ stats, engine: sandbox.engine });
});

sandboxesRouter.get('/:id/logs', async (req, res) => {
  const sandbox = mgr.getSandbox(req.params.id);
  if (!sandbox || sandbox.user_id !== req.user!.sub) return res.status(404).json({ error: 'not_found' });
  if (sandbox.engine !== 'docker' || !sandbox.container_name) {
    return res.json({ logs: '[simulated engine] no container logs — Docker was unavailable when this sandbox was created.' });
  }
  const logs = await cli.containerLogs(sandbox.container_name);
  res.json({ logs });
});

const execSchema = z.object({ command: z.array(z.string()).min(1) });
sandboxesRouter.post('/:id/exec', async (req, res) => {
  const parsed = execSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  const sandbox = mgr.getSandbox(req.params.id);
  if (!sandbox || sandbox.user_id !== req.user!.sub) return res.status(404).json({ error: 'not_found' });
  if (sandbox.engine !== 'docker' || !sandbox.container_name) {
    return res.json({ stdout: `[simulated] $ ${parsed.data.command.join(' ')}\n(no real container — Docker was unavailable when this sandbox was created)`, stderr: '' });
  }
  const result = await cli.execInContainer(sandbox.container_name, parsed.data.command);
  res.json(result);
});

// ── Snapshots ──────────────────────────────────────────────────────────

sandboxesRouter.get('/:id/snapshots', (req, res) => {
  const sandbox = mgr.getSandbox(req.params.id);
  if (!sandbox || sandbox.user_id !== req.user!.sub) return res.status(404).json({ error: 'not_found' });
  res.json({ snapshots: mgr.listSnapshots(req.params.id) });
});

const snapshotSchema = z.object({ label: z.string().min(1).max(120) });
sandboxesRouter.post('/:id/snapshots', async (req, res) => {
  const parsed = snapshotSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  try {
    const snapshot = await mgr.createSnapshot(req.user!.sub, req.params.id, parsed.data.label);
    awardXp(req.user!.sub, 20, `Created snapshot "${parsed.data.label}"`, { snapshotId: snapshot.id });
    const count = mgr.listSnapshots(req.params.id).length;
    if (count >= 3) unlockAchievement(req.user!.sub, 'snapshot-timeline');
    res.status(201).json({ snapshot });
  } catch (err: any) {
    res.status(400).json({ error: 'action_failed', message: err.message });
  }
});

sandboxesRouter.post('/:id/snapshots/:snapshotId/restore', async (req, res) => {
  try {
    await mgr.restoreSnapshot(req.user!.sub, req.params.id, req.params.snapshotId);
    unlockAchievement(req.user!.sub, 'model-mechanic');
    res.json({ sandbox: mgr.getSandbox(req.params.id) });
  } catch (err: any) {
    res.status(400).json({ error: 'action_failed', message: err.message });
  }
});
