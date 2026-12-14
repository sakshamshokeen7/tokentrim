import { rest, supabaseFromEnv } from "../supabase";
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

/**
 * Supabase through its REST API, with the server-only secret key. Row-level security
 * blocks everyone else, and the key never reaches the browser.
 */
export function supabaseStore(url: string, secretKey: string): ReportStore {
  const db = { url, secretKey };

  return {
    async save(report) {
      const id = newReportId();
      const { totals } = report.result;
      const res = await rest(db, "reports", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          id,
          pricing_version: report.pricingVersion,
          inputs: report.inputs,
          result: report.result,
          monthly_current: totals.baselineMonthly,
          monthly_optimized: totals.selfServeMonthly,
          annual_savings: totals.annualSavings,
        }),
      });
      if (!res.ok) throw new Error(`Saving report failed: ${res.status} ${await res.text()}`);
      return id;
    },

    async get(id) {
      const query = new URLSearchParams({
        id: `eq.${id}`,
        select: "id,created_at,pricing_version,inputs,result",
      });
      const res = await rest(db, `reports?${query}`, { headers: { Accept: "application/json" } });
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
  const db = supabaseFromEnv(env);
  if (db) return supabaseStore(db.url, db.secretKey);
  if (env.NODE_ENV === "production") return null;
  return memoryStore((globalForDev.devReports ??= new Map()));
}
