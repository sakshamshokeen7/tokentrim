import { rest, supabaseFromEnv, type Supabase } from "../supabase";

/** Counters shared by every serverless instance, for rate limits and spend caps. */
export interface Quota {
  /**
   * Adds `amount` to the counter if that keeps it within `limit`, and says whether it did.
   * The counter starts again `ttlSeconds` after its first use.
   */
  take(key: string, amount: number, limit: number, ttlSeconds: number): Promise<boolean>;
}

type Counter = { used: number; expiresAt: number };

/** For tests and local development without a database. Follows the same rules as `take_quota` in SQL. */
export function memoryQuota(counters = new Map<string, Counter>(), now = Date.now): Quota {
  return {
    async take(key, amount, limit, ttlSeconds) {
      const saved = counters.get(key);
      const counter = saved && saved.expiresAt > now() ? saved : { used: 0, expiresAt: now() + ttlSeconds * 1000 };
      if (counter.used + amount > limit) return false;
      counters.set(key, { ...counter, used: counter.used + amount });
      return true;
    },
  };
}

/** Calls the `take_quota` function from migration 0002, which checks and adds in one step. */
export function supabaseQuota(db: Supabase): Quota {
  return {
    async take(key, amount, limit, ttlSeconds) {
      const res = await rest(db, "rpc/take_quota", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ p_key: key, p_amount: amount, p_limit: limit, p_ttl_seconds: ttlSeconds }),
      });
      if (!res.ok) throw new Error(`Checking quota failed: ${res.status} ${await res.text()}`);
      return (await res.json()) === true;
    },
  };
}

const globalForDev = globalThis as { devQuotas?: Map<string, Counter> };

/** Supabase when configured, memory in development, nothing in production without a database. */
export function getQuota(env: NodeJS.ProcessEnv = process.env): Quota | null {
  const db = supabaseFromEnv(env);
  if (db) return supabaseQuota(db);
  if (env.NODE_ENV === "production") return null;
  return memoryQuota((globalForDev.devQuotas ??= new Map()));
}
