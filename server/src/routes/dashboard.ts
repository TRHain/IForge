import { Router } from 'express';
import { db } from '../db/client.js';
import { requireAuth } from '../auth/middleware.js';
import { xpProgress } from '../util/gamification.js';
import { getHostStats } from '../util/hostStats.js';
import { getSystemStatus } from '../util/systemStatus.js';
import * as mgr from '../docker/sandboxManager.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get('/', async (req, res) => {
  const userId = req.user!.sub;
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as any;

  const activeSandboxes = mgr.listSandboxes(userId).filter((s) => s.status === 'running' || s.status === 'paused');
  const runningContainers = activeSandboxes.filter((s) => s.status === 'running' && s.engine === 'docker').length;

  const agents = db.prepare(`SELECT * FROM agents WHERE user_id = ?`).all(userId) as any[];
  const activeAgents = agents.filter((a) => a.status === 'running' || a.status === 'idle').length;

  const installedModels = db.prepare(`SELECT * FROM installed_models WHERE user_id = ? AND status != 'removed'`).all(userId) as any[];
  const runningModels = installedModels.filter((m) => m.status === 'ready').length;

  const projects = db.prepare(`SELECT * FROM projects WHERE user_id = ? AND status = 'active'`).all(userId) as any[];

  const completedLessons = (db.prepare(`SELECT COUNT(*) as n FROM lesson_progress WHERE user_id = ? AND status = 'completed'`).get(userId) as { n: number }).n;

  const recentSnapshots = db.prepare(`
    SELECT s.*, sb.name as sandbox_name FROM snapshots s
    JOIN sandboxes sb ON sb.id = s.sandbox_id
    WHERE sb.user_id = ? ORDER BY s.created_at DESC LIMIT 6
  `).all(userId);

  const recentActivity = db.prepare(`SELECT * FROM activity_log WHERE user_id = ? ORDER BY created_at DESC LIMIT 12`).all(userId) as any[];

  const achievements = db.prepare(`
    SELECT a.key, a.name, a.description, a.icon, ua.unlocked_at FROM user_achievements ua
    JOIN achievements a ON a.id = ua.achievement_id
    WHERE ua.user_id = ? ORDER BY ua.unlocked_at DESC
  `).all(userId);
  const achievementCount = (db.prepare(`SELECT COUNT(*) as n FROM achievements`).get() as { n: number }).n;

  // Recommended next lesson: first not-completed lesson (in prerequisite
  // order) whose prerequisites are already completed.
  const allLessons = db.prepare(`SELECT * FROM lessons ORDER BY path_key, order_index ASC`).all() as any[];
  const progressRows = db.prepare(`SELECT lesson_id, status FROM lesson_progress WHERE user_id = ?`).all(userId) as { lesson_id: string; status: string }[];
  const completedKeys = new Set(
    allLessons.filter((l) => progressRows.find((p) => p.lesson_id === l.id && p.status === 'completed')).map((l) => l.key)
  );
  const recommended = allLessons.find((l) => {
    if (completedKeys.has(l.key)) return false;
    const prereqs: string[] = JSON.parse(l.prerequisites_json);
    return prereqs.every((p) => completedKeys.has(p));
  });

  const [hostStats, systemStatus] = await Promise.all([getHostStats(), getSystemStatus()]);

  let netRx = 0, netTx = 0;
  for (const sb of activeSandboxes) {
    const stats = await mgr.liveStats(sb).catch(() => null);
    if (stats) { netRx += stats.netInBytes; netTx += stats.netOutBytes; }
  }

  res.json({
    user: { displayName: user.display_name, role: user.role, streakDays: user.streak_days, ...xpProgress(user.xp) },
    counts: {
      activeLabs: activeSandboxes.length,
      runningContainers,
      runningModels,
      activeAgents,
      activeProjects: projects.length,
      completedLessons,
      sandboxEnvironments: activeSandboxes.length,
      achievementsUnlocked: achievements.length,
      achievementsTotal: achievementCount,
    },
    resources: {
      cpu: hostStats.cpu,
      memory: hostStats.memory,
      disk: hostStats.disk,
      gpu: hostStats.gpu,
      network: { status: systemStatus.environment, rxBytes: netRx, txBytes: netTx, activeSandboxCount: activeSandboxes.length },
    },
    systemStatus,
    activeSandboxes,
    recentSnapshots,
    recentActivity,
    achievements,
    recommendedLesson: recommended ? { key: recommended.key, title: recommended.title, summary: recommended.summary, pathKey: recommended.path_key, xpReward: recommended.xp_reward } : null,
  });
});
