import { createHmac } from "node:crypto";

/**
 * The visitor's IP. On Vercel, x-forwarded-for is set by the platform, not the browser,
 * so the first entry can be trusted. Locally it may be missing.
 */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}

/**
 * We store a keyed hash, never the IP itself. It is enough to count requests from the same
 * address, and without the secret it can't be turned back into an IP by trying every address.
 */
export function hashIp(ip: string, secret: string): string {
  return createHmac("sha256", secret).update(ip).digest("hex").slice(0, 32);
}

/** The hash to count this visitor under. */
export function visitorHash(headers: Headers, env: NodeJS.ProcessEnv = process.env): string {
  return hashIp(clientIp(headers), env.SUPABASE_SECRET_KEY ?? "local");
}
