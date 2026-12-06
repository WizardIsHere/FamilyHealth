import { createHash } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { prisma } from "../db.js";

type Counter = { count: number; resetAt: number };

/** Where fixed-window counters live. */
export interface RateStore {
  /** Counts one more event in `key`'s window and returns the new total. */
  hit(key: string, windowMs: number): Promise<Counter>;
  /** The current window, without counting anything. */
  peek(key: string): Promise<Counter | null>;
}

// Postgres, so every API instance (each Vercel function) sees the same counts.
// One atomic upsert per hit: a window that has ended starts again at 1. Prisma stores
// DateTime as UTC in a column without a time zone, so the SQL clock is pinned to UTC too.
export const postgresStore: RateStore = {
  async hit(key, windowMs) {
    const rows = await prisma.$queryRaw<{ count: number; resetAt: Date }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${key}, 1, (now() AT TIME ZONE 'UTC') + make_interval(secs => ${windowMs / 1000}))
      ON CONFLICT ("key") DO UPDATE SET
        "count"   = CASE WHEN "RateLimit"."resetAt" <= (now() AT TIME ZONE 'UTC') THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" <= (now() AT TIME ZONE 'UTC') THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
      RETURNING "count", "resetAt"`;
    return { count: rows[0].count, resetAt: rows[0].resetAt.getTime() };
  },
  async peek(key) {
    const row = await prisma.rateLimit.findUnique({ where: { key } });
    return row && row.resetAt.getTime() > Date.now() ? { count: row.count, resetAt: row.resetAt.getTime() } : null;
  },
};

/** One process only: for tests, or a single long-lived server. */
export function memoryStore(): RateStore {
  const hits = new Map<string, Counter>();
  return {
    async hit(key, windowMs) {
      const now = Date.now();
      let c = hits.get(key);
      if (!c || c.resetAt <= now) hits.set(key, (c = { count: 0, resetAt: now + windowMs }));
      c.count++;
      return { ...c };
    },
    async peek(key) {
      const c = hits.get(key);
      return c && c.resetAt > Date.now() ? { ...c } : null;
    },
  };
}

/** Old windows are dead weight; the daily job clears them. */
export async function sweepRateLimits() {
  await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: new Date(Date.now() - 24 * 3600 * 1000) } } });
}

// Keys are hashed so IPs and email addresses are never stored as written.
const hashKey = (name: string, raw: string) => createHash("sha256").update(`${name}:${raw}`).digest("base64url");

function tooMany(res: Response, resetAt: number) {
  res.setHeader("Retry-After", Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)));
  return res.status(429).json({ error: "Too many attempts, please wait and try again" });
}

/** Counts every request. `name` keeps different limiters' windows apart. */
export function rateLimit(opts: { name: string; windowMs: number; max: number; key?: (req: Request) => string; store?: RateStore }) {
  const store = opts.store ?? postgresStore;
  return async (req: Request, res: Response, next: NextFunction) => {
    const c = await store.hit(hashKey(opts.name, opts.key?.(req) ?? req.ip ?? "unknown"), opts.windowMs);
    if (c.count > opts.max) return tooMany(res, c.resetAt);
    next();
  };
}

/**
 * Counts only failures, e.g. wrong passwords for one email. Successful sign-ins never
 * use up the allowance, so a shared account (the public demo) can't be locked by traffic.
 */
export function failureLimit(opts: { name: string; windowMs: number; max: number; store?: RateStore }) {
  const store = opts.store ?? postgresStore;
  return {
    /** Sends 429 and returns true when `raw` has used up its failures. */
    async blocked(raw: string, res: Response) {
      const c = await store.peek(hashKey(opts.name, raw));
      if (c && c.count >= opts.max) {
        tooMany(res, c.resetAt);
        return true;
      }
      return false;
    },
    async fail(raw: string) {
      await store.hit(hashKey(opts.name, raw), opts.windowMs);
    },
  };
}
