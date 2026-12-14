/** Server-only access to Supabase's REST API with the secret key. No client library ships. */

export interface Supabase {
  url: string;
  secretKey: string;
}

const TIMEOUT_MS = 5_000;

export function supabaseFromEnv(env: NodeJS.ProcessEnv = process.env): Supabase | null {
  const url = env.SUPABASE_URL;
  const secretKey = env.SUPABASE_SECRET_KEY;
  return url && secretKey ? { url, secretKey } : null;
}

/** Legacy service-role keys are JWTs and go in both headers; new sb_secret_ keys only in apikey. */
export function authHeaders(secretKey: string): Record<string, string> {
  return secretKey.startsWith("eyJ") ? { apikey: secretKey, Authorization: `Bearer ${secretKey}` } : { apikey: secretKey };
}

/** Calls `/rest/v1/<path>` with the key, no caching and a 5-second timeout. */
export function rest({ url, secretKey }: Supabase, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${url.replace(/\/$/, "")}/rest/v1/${path}`, {
    ...init,
    headers: { ...authHeaders(secretKey), ...(init.headers as Record<string, string>) },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}
