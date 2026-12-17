import type { ReactNode } from "react";
import { HIGH_SAVINGS_USD, METERLINE_DISCOUNT } from "@/lib/catalog/assumptions";
import type { ReportResult, WorkloadLine } from "@/lib/engine";
import { formatCount, formatPercent, formatUsd } from "@/lib/format";
import { billMismatches, type BillMismatch } from "@/lib/workload/bill-check";
import { tipsFor, type Tip } from "@/lib/workload/tips";
import { LineBreakdown } from "./line-breakdown";
import { Method } from "./method";
import { SavingsChart } from "./savings-chart";

/** Below a cent a month there is nothing to show. */
const MIN_SAVING = 0.01;

interface ReportProps {
  lines: WorkloadLine[];
  result: ReportResult;
  /** Date the prices were checked: today's catalog, or the snapshot's for a shared report. */
  pricesChecked: string;
  /** Shown under the headline: the save and share box, or a link back to the calculator. */
  actions?: ReactNode;
  /** The call button inside the Meterline panel, shown only for high savings. */
  meterlineAction?: ReactNode;
}

/** The whole results view. No state and no browser APIs, so the share page can render it on the server. */
export function Report({ lines, result, pricesChecked, actions, meterlineAction }: ReportProps) {
  const { totals, outcome } = result;
  const hasSavings = totals.monthlySavings >= MIN_SAVING;
  const tips = tipsFor(lines, result);
  const mismatches = billMismatches(lines, result);

  return (
    <div>
      <Headline result={result} />

      {mismatches.length > 0 && <BillCheck mismatches={mismatches} />}

      {outcome === "high_savings" && <MeterlinePanel totals={totals} action={meterlineAction} />}

      {actions && <div className="mt-8">{actions}</div>}

      {hasSavings && (
        <div className="mt-12">
          <SavingsChart totals={totals} />
        </div>
      )}

      <h3 className="font-narrow mt-16 text-3xl font-bold">
        {hasSavings ? "What to change" : "What we checked"}
      </h3>
      <div className="mt-6 grid gap-4">
        {result.lines.map((line, i) => (
          <LineBreakdown key={line.lineId} input={lines[i]} result={line} position={i + 1} />
        ))}
      </div>

      {tips.length > 0 && <Tips tips={tips} />}

      <Method pricesChecked={pricesChecked} />
    </div>
  );
}

function Headline({ result: { totals, outcome } }: { result: ReportResult }) {
  if (outcome === "already_efficient") {
    const nothing = totals.monthlySavings < MIN_SAVING;
    return (
      <div>
        <h2 id="results" className="font-narrow max-w-3xl text-5xl leading-none font-bold text-balance sm:text-6xl">
          There isn&apos;t much to trim here
        </h2>
        <p className="mt-5 max-w-prose text-lg">
          You spend {formatUsd(totals.baselineMonthly)} a month.{" "}
          {nothing
            ? "We found no change that would lower it and still meet your quality bar."
            : `The changes below would bring that to ${formatUsd(totals.selfServeMonthly)}, saving ${formatUsd(totals.annualSavings)} a year. That may not be worth the engineering time.`}
        </p>
      </div>
    );
  }

  return (
    <div className="grid items-end gap-x-12 gap-y-8 md:grid-cols-[1fr_auto]">
      <h2 id="results" className="font-narrow font-bold">
        <span className="block text-2xl">You could save</span>
        <span className="block text-7xl leading-none sm:text-8xl">{formatUsd(totals.annualSavings)}</span>
        <span className="mt-1 block text-2xl">a year</span>
      </h2>
      <dl className="flex gap-10">
        <Figure label="You pay now" value={totals.baselineMonthly} />
        <Figure label="You could pay" value={totals.selfServeMonthly} />
      </dl>
    </div>
  );
}

function BillCheck({ mismatches }: { mismatches: BillMismatch[] }) {
  return (
    <section aria-labelledby="bill-check" className="mt-8 max-w-prose rounded-lg border-2 border-ink p-5 sm:p-6">
      <h3 id="bill-check" className="text-lg font-semibold">
        These numbers don&apos;t match your bill
      </h3>
      <ul className="mt-2 grid gap-1">
        {mismatches.map((m, i) => (
          <li key={i}>
            {m.name}: your numbers work out to {formatUsd(m.priced)} a month, but you said you pay ${formatCount(m.bill)}.
          </li>
        ))}
      </ul>
      <p className="mt-2">
        Check the requests and token counts. Every saving on this page is worked out from them, so it&apos;s off by
        the same amount.
      </p>
    </section>
  );
}

function Tips({ tips }: { tips: Tip[] }) {
  return (
    <section aria-labelledby="tips" className="mt-16">
      <h3 id="tips" className="font-narrow text-3xl font-bold">
        Also worth checking
      </h3>
      <p className="mt-3 max-w-prose text-muted">
        These can lower the bill too. How much depends on things we didn&apos;t ask about, so they aren&apos;t counted in
        any number on this page.
      </p>
      <ul className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-3">
        {tips.map((tip) => (
          <li key={tip.title} className="border-t-2 border-line pt-3">
            <h4 className="font-semibold">{tip.title}</h4>
            <p className="mt-1">{tip.text}</p>
            <p className="mt-2 text-muted wrap-anywhere">For {tip.workloads.join(", ")}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-narrow mt-1 text-4xl font-bold">{formatUsd(value)}</dd>
      <dd className="text-muted">a month</dd>
    </div>
  );
}

function MeterlinePanel({ totals, action }: { totals: ReportResult["totals"]; action?: ReactNode }) {
  return (
    <aside aria-labelledby="meterline" className="mt-10 rounded-lg bg-tape p-6 text-[#17202a] sm:p-8">
      <h3 id="meterline" className="font-narrow text-3xl font-bold text-balance">
        Meterline can take another {formatUsd(totals.meterlineMonthly * 12)} a year off
      </h3>
      <p className="mt-3 max-w-prose text-lg">
        You&apos;d save more than {formatUsd(HIGH_SAVINGS_USD)} a month on your own. Meterline sells committed API
        capacity at {formatPercent(METERLINE_DISCOUNT)} off list price, which would bring your bill from{" "}
        {formatUsd(totals.selfServeMonthly)} to {formatUsd(totals.withMeterlineMonthly)} a month.
      </p>
      {action}
    </aside>
  );
}
