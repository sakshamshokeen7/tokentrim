/** Choices shared by the lead form and the API. No Zod here, so the browser can import it. */

export const SPEND_BANDS = {
  under_1k: "Under $1,000 a month",
  "1k_10k": "$1,000 to $10,000 a month",
  "10k_50k": "$10,000 to $50,000 a month",
  over_50k: "Over $50,000 a month",
} as const;

export type SpendBand = keyof typeof SPEND_BANDS;

/** Why someone left their email. Matches the check constraint on `leads.intent`. */
export const LEAD_INTENTS = ["save_report", "price_alert", "call"] as const;

export type LeadIntent = (typeof LEAD_INTENTS)[number];

export const LEAD_LIMITS = { email: 254, company: 100, role: 80 } as const;
