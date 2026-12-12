import { PRICES_CHECKED } from "@/lib/catalog";
import { METERLINE_DISCOUNT, ROUTING_SHARE } from "@/lib/catalog/assumptions";
import { formatDate, formatPercent } from "@/lib/format";

const REPO = "https://github.com/sakshamshokeen7/tokentrim/blob/main";

/** The assumptions behind the numbers, next to the numbers. */
export function Method() {
  return (
    <section className="mt-16 max-w-prose">
      <h3 className="font-narrow text-3xl font-bold">How we got these numbers</h3>
      <div className="mt-4 grid gap-3">
        <p>
          Prices are each provider&apos;s published rates, checked on {formatDate(PRICES_CHECKED)}.{" "}
          <a href={`${REPO}/PRICING_SOURCES.md`} className="underline underline-offset-4">
            See every price and its source
          </a>
          . No AI is involved in the maths.
        </p>
        <p>
          Quality tiers start from a public benchmark score, adjusted for each kind of task. Where a model has no score,
          we made a judgement and wrote down why. Weaker models are rated lower on
          long prompts. A tier can&apos;t tell you how a model does on your prompts, so test before you switch.{" "}
          <a href={`${REPO}/MODEL_TIERS.md`} className="underline underline-offset-4">
            See how each model is rated
          </a>
          .
        </p>
        <p>
          Some figures are our assumptions: a 30-day month with steady traffic, and{" "}
          {formatPercent(ROUTING_SHARE.agentic)} to {formatPercent(ROUTING_SHARE.chat)} of requests being easy enough
          for a small model, depending on the task. Meterline&apos;s {formatPercent(METERLINE_DISCOUNT)} discount is
          also assumed.
        </p>
      </div>
    </section>
  );
}
