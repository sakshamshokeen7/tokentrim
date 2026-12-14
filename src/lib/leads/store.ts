import { rest, supabaseFromEnv, type Supabase } from "../supabase";
import type { NewLead } from "./lead";

export interface LeadStore {
  save(lead: NewLead): Promise<void>;
  /** How many leads this IP has left since the given time. Used for the rate limit. */
  countSince(ipHash: string, since: Date): Promise<number>;
}

type SavedLead = NewLead & { createdAt: Date };

/** For tests and local development without a database. Lost on restart. */
export function memoryLeadStore(leads: SavedLead[] = []): LeadStore {
  return {
    async save(lead) {
      leads.push({ ...lead, createdAt: new Date() });
    },
    async countSince(ipHash, since) {
      return leads.filter((lead) => lead.ipHash === ipHash && lead.createdAt >= since).length;
    },
  };
}

export function supabaseLeadStore(db: Supabase): LeadStore {
  return {
    async save(lead) {
      const res = await rest(db, "leads", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          report_id: lead.reportId,
          email: lead.email,
          company: lead.company ?? null,
          role: lead.role ?? null,
          spend_band: lead.spendBand ?? null,
          intent: lead.intent,
          ip_hash: lead.ipHash,
        }),
      });
      if (!res.ok) throw new Error(`Saving lead failed: ${res.status} ${await res.text()}`);
    },

    async countSince(ipHash, since) {
      const query = new URLSearchParams({ ip_hash: `eq.${ipHash}`, created_at: `gte.${since.toISOString()}`, select: "id" });
      // HEAD with count=exact returns only the total, in Content-Range ("*/3").
      const res = await rest(db, `leads?${query}`, { method: "HEAD", headers: { Prefer: "count=exact" } });
      if (!res.ok) throw new Error(`Counting leads failed: ${res.status}`);
      const total = Number(res.headers.get("content-range")?.split("/")[1]);
      if (!Number.isFinite(total)) throw new Error("Counting leads failed: no count returned");
      return total;
    },
  };
}

const globalForDev = globalThis as { devLeads?: SavedLead[] };

/** Same rule as reports: Supabase when configured, memory in development, nothing in production. */
export function getLeadStore(env: NodeJS.ProcessEnv = process.env): LeadStore | null {
  const db = supabaseFromEnv(env);
  if (db) return supabaseLeadStore(db);
  if (env.NODE_ENV === "production") return null;
  return memoryLeadStore((globalForDev.devLeads ??= []));
}
