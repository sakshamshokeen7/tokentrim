import { Calculator } from "@/components/calculator";
import { Intake } from "@/components/intake";
import { LoadExample } from "@/components/load-example";
import { SiteHeader } from "@/components/site-header";
import { TapeBar } from "@/components/tape-bar";
import { analyzeWorkload } from "@/lib/engine";
import { formatUsd } from "@/lib/format";
import { intakeKey } from "@/lib/intake/enabled";
import { EXAMPLE_DRAFTS, parseDraft } from "@/lib/workload/draft";

const exampleLines = EXAMPLE_DRAFTS.map(parseDraft).flatMap((r) => (r.ok ? [r.line] : []));

export default function Home() {
  const { totals } = analyzeWorkload(exampleLines);

  return (
    <>
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-24 sm:px-8">
        <section className="grid items-end gap-x-16 gap-y-10 pt-12 pb-14 md:grid-cols-[1.15fr_1fr] md:pt-20">
          <div>
            <h1 className="font-narrow text-5xl leading-[0.98] font-bold text-balance sm:text-6xl">
              Find out what your LLM bill should be
            </h1>
            <p className="mt-5 max-w-[34rem] text-lg text-muted">
              Describe what you run. We price it against current models from six providers and show what switching,
              routing, caching and batching would save.
            </p>
          </div>

          <div>
            <h2 className="font-medium">A support bot and a nightly tagging job, both on GPT-4o</h2>
            <div className="mt-4">
              <TapeBar keep={totals.selfServeMonthly / totals.baselineMonthly} />
            </div>
            <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4">
              <span>
                <strong className="font-narrow mr-0.5 text-2xl">{formatUsd(totals.selfServeMonthly)}</strong> a month is enough
              </span>
              <span className="text-muted">{formatUsd(totals.baselineMonthly)} today</span>
            </p>
            <LoadExample />
          </div>
        </section>

        {intakeKey() && <Intake />}
        <Calculator />
      </main>
    </>
  );
}
