/**
 * Google allows its free Gemini tier in an app only for visitors outside the EEA, the UK and
 * Switzerland: https://ai.google.dev/gemini-api/terms. Once billing is on, this check can go.
 */
const PAID_TIER_ONLY = new Set(
  (
    "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " + // EU
    "IS LI NO CH GB"
  ).split(" "),
);

/** Vercel sets the country header from the visitor's IP. It's missing in development. */
export function intakeAllowedFrom(headers: Headers): boolean {
  return !PAID_TIER_ONLY.has(headers.get("x-vercel-ip-country") ?? "");
}
