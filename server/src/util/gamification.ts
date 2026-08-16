import { db } from '../db/client.js';
import { newId } from './id.js';

// Cumulative XP required to reach each of the 8 learning-path levels
// (0 Explorer .. 7 AI Architect). Tuned so a motivated learner reaches
// AI Architect after roughly completing the full path, not by grinding.
export const LEVEL_THRESHOLDS = [0, 300, 900, 2000, 3600, 5600, 8000, 11000];

export const LEVEL_NAMES = [
  'Explorer',
  'AI Fundamentals',
  'AI Builder',
  'AI Engineer',
  'Agent Engineer',
  'MLOps Engineer',
  'AI Security Engineer',
  'AI Architect',
];

export function levelForXp(xp: number): number {
  let level = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_THRESHOLDS[i]) level = i;
  }
  return level;
}

export function xpProgress(xp: number): { level: number; levelName: string; currentLevelXp: number; nextLevelXp: number | null; progressPct: number } {
  const level = levelForXp(xp);
  const currentThreshold = LEVEL_THRESHOLDS[level];
  const nextThreshold = LEVEL_THRESHOLDS[level + 1] ?? null;
  const currentLevelXp = xp - currentThreshold;
  const span = nextThreshold !== null ? nextThreshold - currentThreshold : 1;
  const progressPct = nextThreshold !== null ? Math.min(100, Math.round((currentLevelXp / span) * 100)) : 100;
  return { level, levelName: LEVEL_NAMES[level], currentLevelXp, nextLevelXp: nextThreshold, progressPct };
}

export function awardXp(userId: string, amount: number, reason: string, meta: Record<string, unknown> = {}) {
  db.prepare(`INSERT INTO xp_events (id, user_id, amount, reason, meta_json) VALUES (?, ?, ?, ?, ?)`)
    .run(newId('xpe'), userId, amount, reason, JSON.stringify(meta));

  const user = db.prepare(`SELECT xp FROM users WHERE id = ?`).get(userId) as { xp: number } | undefined;
  if (!user) return;
  const newXp = user.xp + amount;
  const newLevel = levelForXp(newXp);
  db.prepare(`UPDATE users SET xp = ?, level = ? WHERE id = ?`).run(newXp, newLevel, userId);

  logActivity(userId, 'xp_awarded', `+${amount} XP — ${reason}`, { amount, reason, ...meta });
}

export function logActivity(userId: string, type: string, message: string, meta: Record<string, unknown> = {}) {
  db.prepare(`INSERT INTO activity_log (id, user_id, type, message, meta_json) VALUES (?, ?, ?, ?, ?)`)
    .run(newId('act'), userId, type, message, JSON.stringify(meta));
}

export function unlockAchievement(userId: string, achievementKey: string): { unlocked: boolean; alreadyHad: boolean } {
  const achievement = db.prepare(`SELECT * FROM achievements WHERE key = ?`).get(achievementKey) as
    | { id: string; name: string; xp_reward: number }
    | undefined;
  if (!achievement) return { unlocked: false, alreadyHad: false };

  const existing = db.prepare(`SELECT 1 FROM user_achievements WHERE user_id = ? AND achievement_id = ?`).get(userId, achievement.id);
  if (existing) return { unlocked: false, alreadyHad: true };

  db.prepare(`INSERT INTO user_achievements (id, user_id, achievement_id) VALUES (?, ?, ?)`)
    .run(newId('uach'), userId, achievement.id);
  awardXp(userId, achievement.xp_reward, `Achievement unlocked: ${achievement.name}`, { achievementKey });
  logActivity(userId, 'achievement_unlocked', `Achievement unlocked: ${achievement.name}`, { achievementKey });
  return { unlocked: true, alreadyHad: false };
}

export function touchStreak(userId: string) {
  const user = db.prepare(`SELECT streak_days, last_active_date FROM users WHERE id = ?`).get(userId) as
    | { streak_days: number; last_active_date: string | null }
    | undefined;
  if (!user) return;
  const today = new Date().toISOString().slice(0, 10);
  if (user.last_active_date === today) return; // already counted today

  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const newStreak = user.last_active_date === yesterday ? user.streak_days + 1 : 1;
  db.prepare(`UPDATE users SET streak_days = ?, last_active_date = ? WHERE id = ?`).run(newStreak, today, userId);
}
