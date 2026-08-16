import type { NextFunction, Request, Response } from 'express';

// Minimal in-memory rate limiter — no extra dependency needed for a
// self-hosted, single-instance deployment. For a multi-instance deployment,
// swap this for a Redis-backed limiter (see ARCHITECTURE.md).
interface Bucket { count: number; resetAt: number }
const buckets = new Map<string, Bucket>();

export function rateLimit(opts: { windowMs: number; max: number }) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      buckets.set(key, { count: 1, resetAt: now + opts.windowMs });
      return next();
    }
    if (bucket.count >= opts.max) {
      return res.status(429).json({ error: 'rate_limited', message: 'Too many attempts — try again shortly.' });
    }
    bucket.count += 1;
    next();
  };
}
