/**
 * Formatters are made on first use: building one is slow on a phone, and the form
 * mostly doesn't need them until results are shown.
 */
function lazy(options: Intl.NumberFormatOptions) {
  let formatter: Intl.NumberFormat | undefined;
  return (n: number) => (formatter ??= new Intl.NumberFormat("en-US", options)).format(n);
}

const whole = lazy({ style: "currency", currency: "USD", maximumFractionDigits: 0 });
const cents = lazy({ style: "currency", currency: "USD" });
const count = lazy({});

/** Cents only matter on small amounts: $8.13, but $460 and $9,579. */
export function formatUsd(amount: number): string {
  if (amount === 0) return "$0";
  if (amount < 0.01) return "<$0.01";
  return amount < 99.995 ? cents(amount) : whole(amount);
}

/**
 * For figures shown as a sum: one precision for the whole group, so the parts
 * visibly add up. `largest` is the biggest amount in the group.
 */
export function formatUsdIn(largest: number): (amount: number) => string {
  return largest < 10_000 ? cents : whole;
}

/** A per-1M-token price: $0.10, $2.00, $0.044. */
export function formatPrice(usd: number): string {
  return usd.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 3 });
}

export function formatCount(n: number): string {
  return count(n);
}

/** Rounds to a whole percent without claiming 0% or 100% for something that isn't. */
export function formatPercent(share: number): string {
  if (share > 0 && share < 0.01) return "<1%";
  if (share < 1 && share > 0.99) return ">99%";
  return `${Math.round(share * 100)}%`;
}

/** "2026-12-11" → "11 Dec 2026" */
export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
