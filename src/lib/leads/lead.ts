import { z } from "zod";
import { isReportId } from "../reports/id";
import { LEAD_INTENTS, LEAD_LIMITS, SPEND_BANDS, type LeadIntent, type SpendBand } from "./options";

/** Blank optional text becomes undefined, so the database gets null rather than "". */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);

export const createLeadSchema = z.object({
  reportId: z.string().refine(isReportId, "Unknown report"),
  email: z.string().trim().toLowerCase().max(LEAD_LIMITS.email).pipe(z.email()),
  company: optionalText(LEAD_LIMITS.company),
  role: optionalText(LEAD_LIMITS.role),
  spendBand: z.enum(Object.keys(SPEND_BANDS) as [SpendBand, ...SpendBand[]]).optional(),
  intent: z.enum(LEAD_INTENTS).default("save_report"),
  /** Hidden from people. Bots that fill every field fill this one too. */
  website: z.string().max(200).optional(),
});

/** What gets stored. Never shown on the public report page. */
export interface NewLead {
  reportId: string;
  email: string;
  company?: string;
  role?: string;
  spendBand?: SpendBand;
  intent: LeadIntent;
  ipHash: string;
}
