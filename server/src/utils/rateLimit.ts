import { config } from "../config";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateVerdict {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  retryAfter: number;
}

/**
 * Fixed-window counter held in memory. Sufficient for a single-instance free
 * tier; swap the map for Redis if this is ever run behind more than one node.
 */
export function checkRateLimit(key: string): RateVerdict {
  const now = Date.now();
  const { windowMs, max } = config.rateLimit;
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: max - 1, resetAt: now + windowMs, retryAfter: 0 };
  }

  existing.count += 1;
  const allowed = existing.count <= max;
  return {
    allowed,
    remaining: Math.max(0, max - existing.count),
    resetAt: existing.resetAt,
    retryAfter: allowed ? 0 : Math.ceil((existing.resetAt - now) / 1000),
  };
}

/** Expired buckets would otherwise accumulate for the process lifetime. */
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, 60_000).unref?.();

export const clientKey = (request: Request, server?: { requestIP?: (r: Request) => { address: string } | null }) => {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || server?.requestIP?.(request)?.address || "local";
};
