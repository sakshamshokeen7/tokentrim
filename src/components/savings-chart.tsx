import { METERLINE_DISCOUNT } from "@/lib/catalog/assumptions";
import { LEVER_ORDER, type ReportResult } from "@/lib/engine";
import { formatPercent, formatUsdIn } from "@/lib/format";
import { LEVER_LABELS } from "@/lib/workload/labels";
import { TapeBar } from "./tape-bar";

interface Step {
  key: string;
  label: string;
  value: string;
  /** Shares of today's bill, 0–1. */
  keep: number;
  cut: number;
  strong?: boolean;
}

/** Today's bill, trimmed one lever at a time in the order the engine applies them. */
export function SavingsChart({ totals }: { totals: ReportResult["totals"] }) {
  const share = (amount: number) => (totals.baselineMonthly > 0 ? amount / totals.baselineMonthly : 0);

  const usd = formatUsdIn(totals.baselineMonthly);

  let left = totals.baselineMonthly;
  const levers: Step[] = [];
  for (const lever of LEVER_ORDER) {
    const saving = totals.byLever[lever];
    left -= saving;
    levers.push({
      key: lever,
      label: LEVER_LABELS[lever],
      value: saving > 0 ? `−${usd(saving)}` : usd(0),
      keep: share(left),
      cut: share(saving),
    });
  }

  const steps: Step[] = [
    { key: "now", label: "You pay now", value: usd(totals.baselineMonthly), keep: 1, cut: 0, strong: true },
    ...levers,
    {
      key: "after",
      label: "You could pay",
      value: usd(totals.selfServeMonthly),
      keep: share(totals.selfServeMonthly),
      cut: 0,
      strong: true,
    },
  ];

  return (
    <figure>
      <figcaption>
        <h3 className="font-narrow text-3xl font-bold">Where the savings come from</h3>
        <p className="mt-2 max-w-prose text-muted">
          Monthly cost. Each cut is measured on what the one above it left, so nothing is counted twice.
        </p>
      </figcaption>
      <ol className="mt-6 grid gap-4 sm:gap-3">
        {steps.map((step) => (
          <StepRow key={step.key} step={step} />
        ))}
      </ol>
      <div className="mt-5 border-t border-line pt-5">
        <StepRow
          as="div"
          step={{
            key: "meterline",
            label: `With Meterline, ${formatPercent(METERLINE_DISCOUNT)} off`,
            value: usd(totals.withMeterlineMonthly),
            keep: share(totals.withMeterlineMonthly),
            cut: share(totals.meterlineMonthly),
          }}
        />
      </div>
    </figure>
  );
}

function StepRow({ step, as: Tag = "li" }: { step: Step; as?: "li" | "div" }) {
  return (
    <Tag
      className={`grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1.5 sm:grid-cols-[12.5rem_1fr_6rem] ${step.strong ? "font-semibold" : ""}`}
    >
      <span>{step.label}</span>
      <span className="font-narrow text-right text-lg font-semibold sm:order-last">{step.value}</span>
      <span className="col-span-2 sm:col-span-1">
        <TapeBar keep={step.keep} cut={step.cut} />
      </span>
    </Tag>
  );
}
