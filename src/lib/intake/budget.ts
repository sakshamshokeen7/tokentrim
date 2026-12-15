import type { Quota } from "../guard/quota";

/**
 * Below the brief's $5 limit on purpose. The counter resets at midnight UTC, so even a
 * visitor who spends two days' budget around midnight stays under $5 in any 24 hours.
 */
export const DAILY_BUDGET_USD = 2;
const TWO_DAYS_SECONDS = 2 * 24 * 60 * 60;

/** Runs a paid call inside the daily budget. */
export interface Budget {
  /** Sets aside the most the call could cost. False means today's budget can't cover it. */
  reserve(usd: number): Promise<boolean>;
  /** Swaps the reservation for the real cost. Without one the reservation stands. */
  settle(reservedUsd: number, actualUsd: number | undefined): Promise<void>;
}

export function dailyBudget(quota: Quota, now = new Date()): Budget {
  // Fixed when the request starts, so a call that runs past midnight settles on the same day.
  const key = `intake-usd:${now.toISOString().slice(0, 10)}`;
  return {
    reserve: (usd) => quota.take(key, usd, DAILY_BUDGET_USD, TWO_DAYS_SECONDS),
    async settle(reservedUsd, actualUsd) {
      if (actualUsd === undefined) return;
      try {
        await quota.take(key, actualUsd - reservedUsd, DAILY_BUDGET_USD, TWO_DAYS_SECONDS);
      } catch (err) {
        console.error(err); // the reservation stays, which only makes the cap stricter
      }
    },
  };
}
