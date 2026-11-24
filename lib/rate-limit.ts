/** Simple in-memory rate limit + lockout for login routes (per process). */

type Bucket = {
  fails: number;
  windowStartMs: number;
  lockedUntilMs: number;
};

const buckets = new Map<string, Bucket>();

const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const MAX_FAILS = 5;

export function clientKey(req: Request, prefix: string): string {
  const fwd = req.headers.get("x-forwarded-for");
  const ip = (fwd?.split(",")[0] || req.headers.get("x-real-ip") || "local").trim();
  return `${prefix}:${ip}`;
}

export function assertNotLocked(key: string): void {
  const b = buckets.get(key);
  if (!b) return;
  if (b.lockedUntilMs > Date.now()) {
    const mins = Math.ceil((b.lockedUntilMs - Date.now()) / 60_000);
    throw new Error(`Too many attempts — try again in ${mins} minute(s)`);
  }
}

export function recordAuthFailure(key: string): void {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now - b.windowStartMs > WINDOW_MS) {
    b = { fails: 0, windowStartMs: now, lockedUntilMs: 0 };
  }
  b.fails += 1;
  if (b.fails >= MAX_FAILS) {
    b.lockedUntilMs = now + LOCK_MS;
    b.fails = 0;
    b.windowStartMs = now;
  }
  buckets.set(key, b);
}

export function recordAuthSuccess(key: string): void {
  buckets.delete(key);
}
