import { newReportId } from "./id";
import type { NewReport, StoredReport } from "./report";

export interface ReportStore {
  /** Saves the report and returns its id. */
  save(report: NewReport): Promise<string>;
  get(id: string): Promise<StoredReport | null>;
}

/** For tests and local development without a database. Lost on restart. */
export function memoryStore(reports = new Map<string, StoredReport>()): ReportStore {
  return {
    async save(report) {
      const id = newReportId();
      reports.set(id, { ...report, id, createdAt: new Date().toISOString() });
      return id;
    },
    async get(id) {
      return reports.get(id) ?? null;
    },
  };
}

interface ReportRow {
  id: string;
  created_at: string;
  pricing_version: string;
  inputs: StoredReport["inputs"];
  result: StoredReport["result"];
}

const TIMEOUT_MS = 5_000;

/**
 * Supabase through its REST API, with the server-only secret key. Row-level security
 * blocks everyone else, and the key never reaches the browser.
 */
export function supabaseStore(url: string, secretKey: string): ReportStore {
  const endpoint = `${url.replace(/\/$/, "")}/rest/v1/reports`;
  // Legacy service-role keys are JWTs and go in both headers; new sb_secret_ keys only in apikey.
  const auth: Record<string, string> = secretKey.startsWith("eyJ")
    ? { apikey: secretKey, Authorization: `Bearer ${secretKey}` }
    : { apikey: secretKey };

  return {
    async save(report) {
      const id = newReportId();
      const { totals } = report.result;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { ...auth, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          id,
          pricing_version: report.pricingVersion,
          inputs: report.inputs,
          result: report.result,
          monthly_current: totals.baselineMonthly,
          monthly_optimized: totals.selfServeMonthly,
          annual_savings: totals.annualSavings,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`Saving report failed: ${res.status} ${await res.text()}`);
      return id;
    },

    async get(id) {
      const query = new URLSearchParams({
        id: `eq.${id}`,
        select: "id,created_at,pricing_version,inputs,result",
      });
      const res = await fetch(`${endpoint}?${query}`, {
        headers: { ...auth, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`Loading report failed: ${res.status} ${await res.text()}`);
      const [row] = (await res.json()) as ReportRow[];
      return row
        ? {
            id: row.id,
            createdAt: row.created_at,
            pricingVersion: row.pricing_version,
            inputs: row.inputs,
            result: row.result,
          }
        : null;
    },
  };
}

const globalForDev = globalThis as { devReports?: Map<string, StoredReport> };

/**
 * Supabase when it's configured. Without it, an in-memory store in development and tests,
 * and nothing in production, so a missing setting shows up as "sharing unavailable"
 * instead of links that stop working after a restart.
 */
export function getReportStore(env: NodeJS.ProcessEnv = process.env): ReportStore | null {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY;
  if (url && key) return supabaseStore(url, key);
  if (env.NODE_ENV === "production") return null;
  return memoryStore((globalForDev.devReports ??= new Map()));
}
