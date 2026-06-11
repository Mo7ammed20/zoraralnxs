import Redis from "ioredis";

declare global {
  // eslint-disable-next-line no-var
  var __redis: Redis | undefined;
}

let redis: Redis;

if (process.env.REDIS_URL) {
  redis = global.__redis ?? new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    retryStrategy: (times) => Math.min(times * 50, 2000),
    enableReadyCheck: false,
    lazyConnect: true,
  });

  if (process.env.NODE_ENV !== "production") {
    global.__redis = redis;
  }
} else {
  // In-memory fallback for dev
  const store = new Map<string, { value: string; expires?: number }>();

  redis = {
    get: async (key: string) => {
      const item = store.get(key);
      if (!item) return null;
      if (item.expires && Date.now() > item.expires) {
        store.delete(key);
        return null;
      }
      return item.value;
    },
    set: async (key: string, value: string, ...args: unknown[]) => {
      let expires: number | undefined;
      // Handle EX option
      const exIdx = (args as string[]).findIndex((a: unknown) => a === "EX");
      if (exIdx >= 0) expires = Date.now() + Number((args as unknown[])[exIdx + 1]) * 1000;
      store.set(key, { value, expires });
      return "OK";
    },
    setex: async (key: string, seconds: number, value: string) => {
      store.set(key, { value, expires: Date.now() + seconds * 1000 });
      return "OK";
    },
    del: async (...keys: string[]) => {
      keys.forEach((k) => store.delete(k));
      return keys.length;
    },
    incr: async (key: string) => {
      const item = store.get(key);
      const n = parseInt(item?.value ?? "0") + 1;
      store.set(key, { value: String(n), expires: item?.expires });
      return n;
    },
    expire: async (key: string, seconds: number) => {
      const item = store.get(key);
      if (item) store.set(key, { ...item, expires: Date.now() + seconds * 1000 });
      return 1;
    },
    ttl: async (key: string) => {
      const item = store.get(key);
      if (!item?.expires) return -1;
      return Math.max(0, Math.floor((item.expires - Date.now()) / 1000));
    },
    exists: async (key: string) => (store.has(key) ? 1 : 0),
    keys: async (pattern: string) => {
      const regex = new RegExp("^" + pattern.replace(/\*/g, ".*") + "$");
      return [...store.keys()].filter((k) => regex.test(k));
    },
  } as unknown as Redis;
}

export { redis };
export default redis;

// ─── Cache Helpers ──────────────────────────────────────────────────────

/** Cache a value with TTL */
export async function cacheSet(key: string, value: unknown, ttl = 300): Promise<void> {
  await redis.setex(key, ttl, JSON.stringify(value));
}

/** Get cached value */
export async function cacheGet<T>(key: string): Promise<T | null> {
  const raw = await redis.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Delete cached value */
export async function cacheDel(key: string): Promise<void> {
  await redis.del(key);
}

/** Get or set (cache-aside pattern) */
export async function cacheGetOrSet<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl = 300
): Promise<T> {
  const cached = await cacheGet<T>(key);
  if (cached !== null) return cached;

  const fresh = await fetcher();
  await cacheSet(key, fresh, ttl);
  return fresh;
}

// ─── Rate Limiting ──────────────────────────────────────────────────────

export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; reset: number }> {
  const redisKey = `rl:${key}`;

  const current = await redis.incr(redisKey);
  if (current === 1) {
    await redis.expire(redisKey, windowSeconds);
  }

  const ttl = await redis.ttl(redisKey);
  const allowed = current <= limit;
  const remaining = Math.max(0, limit - current);
  const reset = Date.now() + ttl * 1000;

  return { allowed, remaining, reset };
}

// ─── Redirect Session ───────────────────────────────────────────────────

export async function setRedirectSession(
  sessionKey: string,
  data: { linkId: string; step: number; ip?: string }
): Promise<void> {
  await cacheSet(`rs:${sessionKey}`, data, 300); // 5 minute TTL
}

export async function getRedirectSession(
  sessionKey: string
): Promise<{ linkId: string; step: number; ip?: string } | null> {
  return cacheGet(`rs:${sessionKey}`);
}

export async function updateRedirectStep(
  sessionKey: string,
  step: number
): Promise<void> {
  const session = await getRedirectSession(sessionKey);
  if (session) {
    await cacheSet(`rs:${sessionKey}`, { ...session, step }, 300);
  }
}
