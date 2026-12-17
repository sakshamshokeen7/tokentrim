import type { LineResult, ModelOption, WorkloadLine } from "@/lib/engine";
import { formatPrice, formatUsd, formatUsdIn } from "@/lib/format";
import { guideFor } from "@/lib/workload/guides";
import { LEVER_LABELS, TASK_LABELS, TIER_LABELS } from "@/lib/workload/labels";

interface LineBreakdownProps {
  input: WorkloadLine;
  result: LineResult;
  position: number;
}

export function LineBreakdown({ input, result, position }: LineBreakdownProps) {
  const saving = result.baselineMonthly - result.selfServeMonthly;
  const usd = formatUsdIn(result.baselineMonthly);
  const switched = result.recommendedModelId !== result.currentModelId;
  const applied = result.levers.filter((l) => l.applied);
  const skipped = result.levers.filter((l) => !l.applied);

  return (
    <article className="rounded-lg bg-surface p-5 sm:p-7">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h4 className="font-narrow text-2xl font-bold">{input.label ?? `Workload ${position}`}</h4>
        <p className="text-muted">{TASK_LABELS[result.taskType]}</p>
      </header>

      <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-3">
        <Change label="Now" model={result.currentModelName} cost={usd(result.baselineMonthly)} />
        <Change
          label={switched ? "Switch to" : "Keep"}
          model={result.recommendedModelName}
          cost={usd(result.selfServeMonthly)}
        />
        <div>
          <dt className="text-muted">You save</dt>
          <dd className="font-narrow mt-0.5 text-2xl font-bold">{usd(saving)}</dd>
          <dd className="text-muted">a month</dd>
        </div>
      </dl>

      <p className="mt-5 max-w-prose">{result.reason}</p>

      {applied.length > 0 && (
        <ul className="mt-5 grid gap-2">
          {applied.map((l) => {
            const guide = guideFor(l.lever, result.plan);
            return (
              <li key={l.lever} className="flex items-baseline justify-between gap-6 border-b border-line pb-2">
                <span>
                  {l.note}
                  {guide && (
                    <>
                      {" "}
                      <a href={guide.url} className="underline underline-offset-4">
                        {guide.text}
                      </a>
                    </>
                  )}
                </span>
                <span className="font-narrow shrink-0 font-semibold">−{usd(l.saving)}</span>
              </li>
            );
          })}
        </ul>
      )}

      {skipped.length > 0 && (
        <details className="mt-4">
          <summary className="w-fit py-2 font-medium">What we left out, and why</summary>
          <ul className="mt-1 grid max-w-prose gap-2 text-muted">
            {skipped.map((l) => (
              <li key={l.lever}>
                <span className="font-medium text-ink">{LEVER_LABELS[l.lever]}:</span> {l.note}
              </li>
            ))}
          </ul>
        </details>
      )}

      {result.warnings.length > 0 && (
        <div className="mt-4 max-w-prose border-l-4 border-tape pl-4">
          <p className="font-medium">Worth knowing</p>
          <ul className="mt-1 grid gap-1 text-muted">
            {result.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <Options options={result.options} recommendedId={result.recommendedModelId} />
    </article>
  );
}

function Change({ label, model, cost }: { label: string; model: string; cost: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold">{model}</dd>
      <dd className="text-muted">{cost} a month</dd>
    </div>
  );
}

function Options({ options, recommendedId }: { options: ModelOption[]; recommendedId: string }) {
  return (
    <section className="mt-7">
      <h5 className="font-semibold">
        {options.length === 1 ? "Nothing cheaper meets your bar" : `Your ${options.length} cheapest options`}
      </h5>
      <ul className="mt-3 grid gap-x-8 gap-y-5 sm:grid-cols-3">
        {options.map((o) => (
          <li key={o.modelId} className="border-t-2 border-line pt-3 first:border-ink">
            <p className="font-semibold">{o.name}</p>
            <p className="text-muted">
              {o.modelId === recommendedId ? "Our pick" : o.isCurrent ? "Your model today" : o.provider}
            </p>
            <p className="mt-2">
              <strong className="font-narrow text-xl">{formatUsd(o.monthlyCost)}</strong> a month
            </p>
            <p>{TIER_LABELS[o.tier]} quality for this task</p>
            <p>
              <a href={o.sourceUrl} className="underline underline-offset-4">
                {formatPrice(o.prices.input)} in, {formatPrice(o.prices.output)} out
              </a>{" "}
              per 1M tokens
            </p>
            <p className="mt-2 text-muted">{o.tradeoff}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
