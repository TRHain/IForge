import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { newId } from '../util/id.js';
import { hashPassword, verifyPassword, verifyToolsPassword } from '../auth/crypto.js';
import { signToken } from '../auth/tokens.js';
import { requireAuth } from '../auth/middleware.js';
import { logActivity, touchStreak, xpProgress } from '../util/gamification.js';
import { rateLimit } from '../util/rateLimit.js';
import { config } from '../config.js';

export const authRouter = Router();

// Auth endpoints are the classic brute-force target — cap attempts per IP.
const authRateLimit = rateLimit({ windowMs: 60_000, max: 10 });
authRouter.use(['/login', '/register'], authRateLimit);

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  displayName: z.string().min(1).max(80),
});

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  password_hash: string;
  password_salt: string;
  role: string;
  level: number;
  xp: number;
  streak_days: number;
  onboarding_goal: string | null;
  onboarding_completed_at: string | null;
}

function toPublicUser(u: UserRow) {
  return {
    id: u.id,
    email: u.email,
    displayName: u.display_name,
    role: u.role,
    streakDays: u.streak_days,
    onboardingGoal: u.onboarding_goal,
    onboardingCompleted: !!u.onboarding_completed_at,
    ...xpProgress(u.xp),
    xp: u.xp,
  };
}

authRouter.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid input.' });
  }
  const { email, password, displayName } = parsed.data;

  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email.toLowerCase());
  if (existing) {
    return res.status(409).json({ error: 'email_taken', message: 'An account with that email already exists.' });
  }

  const { hash, salt } = hashPassword(password);
  const id = newId('usr');
  // First registered user becomes admin — convenient for a fresh self-hosted instance.
  const isFirstUser = (db.prepare(`SELECT COUNT(*) as n FROM users`).get() as { n: number }).n === 0;

  db.prepare(`
    INSERT INTO users (id, email, display_name, password_hash, password_salt, role)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, email.toLowerCase(), displayName, hash, salt, isFirstUser ? 'admin' : 'student');

  logActivity(id, 'account_created', `Welcome to iForge, ${displayName}.`);
  touchStreak(id);

  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id) as UserRow;
  const token = signToken({ sub: user.id, email: user.email, role: user.role });
  res.status(201).json({ token, user: toPublicUser(user) });
});

const loginSchema = z.object({ email: z.string().min(1).max(254), password: z.string().min(1) });

authRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'validation_error', message: 'Enter a valid email and password.' });
  }
  const { email: identifier, password } = parsed.data;
  const isToolsAdmin = !!config.toolsAuthUsername && identifier.toLowerCase() === config.toolsAuthUsername.toLowerCase();
  const lookupEmail = isToolsAdmin ? `${config.toolsAuthUsername.toLowerCase()}@local.iforge` : identifier.toLowerCase();
  let user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(lookupEmail) as UserRow | undefined;

  if (!user && isToolsAdmin && verifyToolsPassword(password, config.toolsAuthSalt, config.toolsAuthPasswordHash)) {
    const { hash, salt } = hashPassword(password);
    const id = newId('usr');
    db.prepare(`
      INSERT INTO users (id, email, display_name, password_hash, password_salt, role)
      VALUES (?, ?, ?, ?, ?, 'admin')
    `).run(id, lookupEmail, config.toolsAuthUsername, hash, salt);
    logActivity(id, 'account_created', 'Created iForge admin from the approved EchoWerks Tools credential.');
    user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id) as UserRow;
  }

  if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
    return res.status(401).json({ error: 'invalid_credentials', message: 'Incorrect email or password.' });
  }

  touchStreak(user.id);
  const refreshed = db.prepare(`SELECT * FROM users WHERE id = ?`).get(user.id) as UserRow;
  const token = signToken({ sub: refreshed.id, email: refreshed.email, role: refreshed.role });
  res.json({ token, user: toPublicUser(refreshed) });
});

authRouter.get('/me', requireAuth, (req, res) => {
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.user!.sub) as UserRow | undefined;
  if (!user) return res.status(404).json({ error: 'not_found' });
  res.json({ user: toPublicUser(user) });
});

const onboardingSchema = z.object({ goal: z.string().min(1) });

authRouter.post('/onboarding', requireAuth, (req, res) => {
  const parsed = onboardingSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation_error' });
  db.prepare(`UPDATE users SET onboarding_goal = ?, onboarding_completed_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`)
    .run(parsed.data.goal, req.user!.sub);
  logActivity(req.user!.sub, 'onboarding_completed', `Set learning goal: ${parsed.data.goal}`);
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.user!.sub) as UserRow;
  res.json({ user: toPublicUser(user) });
});
