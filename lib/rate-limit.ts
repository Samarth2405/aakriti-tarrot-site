import type { NextRequest } from "next/server";

interface BucketEntry {
  attempts: number[];
}

const globalRateStore = globalThis as unknown as {
  __tbaRateLimits?: Map<string, BucketEntry>;
};

function getStore(): Map<string, BucketEntry> {
  if (!globalRateStore.__tbaRateLimits) {
    globalRateStore.__tbaRateLimits = new Map();
  }
  return globalRateStore.__tbaRateLimits;
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

export function checkRateLimit(
  scope: string,
  key: string,
  maxFailures = 10,
  windowMs = 15 * 60 * 1000
): { allowed: boolean; retryAfterSec: number } {
  const store = getStore();
  const fullKey = `${scope}:${key}`;
  const entry = store.get(fullKey);
  if (!entry) return { allowed: true, retryAfterSec: 0 };

  const cutoff = Date.now() - windowMs;
  const recent = entry.attempts.filter((ts) => ts > cutoff);
  if (recent.length === 0) {
    store.delete(fullKey);
    return { allowed: true, retryAfterSec: 0 };
  }
  entry.attempts = recent;

  if (recent.length >= maxFailures) {
    const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - Date.now()) / 1000));
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordRateLimitFailure(
  scope: string,
  key: string,
  windowMs = 15 * 60 * 1000
): void {
  const store = getStore();
  if (store.size > 2000) store.clear();

  const fullKey = `${scope}:${key}`;
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = store.get(fullKey)?.attempts.filter((ts) => ts > cutoff) ?? [];
  existing.push(now);
  store.set(fullKey, { attempts: existing });
}

export function clearRateLimitFailures(scope: string, key: string): void {
  getStore().delete(`${scope}:${key}`);
}
