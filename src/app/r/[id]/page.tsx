import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CallMeterline } from "@/components/call-meterline";
import { EditCopy } from "@/components/edit-copy";
import { Report } from "@/components/report";
import { SiteHeader } from "@/components/site-header";
import { PRICES_CHECKED } from "@/lib/catalog";
import { formatDate, formatUsd } from "@/lib/format";
import { loadReport } from "@/lib/reports/load";
import type { StoredReport } from "@/lib/reports/report";

/** One line for the browser tab and link previews. */
function summary({ result: { totals, outcome } }: StoredReport) {
  if (outcome === "already_efficient") {
    return {
      title: `A ${formatUsd(totals.baselineMonthly)}/month LLM bill that's already lean`,
      description: "A TokenTrim report. Prices checked against six providers' published rates.",
    };
  }
  return {
    title: `${formatUsd(totals.annualSavings)} a year off an LLM bill`,
    description: `From ${formatUsd(totals.baselineMonthly)} to ${formatUsd(totals.selfServeMonthly)} a month by switching models, routing, caching and batching. A TokenTrim report.`,
  };
}

export async function generateMetadata({ params }: PageProps<"/r/[id]">): Promise<Metadata> {
  const { id } = await params;
  const report = await loadReport(id);
  if (!report) notFound();

  const { title, description } = summary(report);
  return {
    title: `${title} | TokenTrim`,
    description,
    // Shared reports are unlisted: reachable by link, kept out of search results.
    robots: { index: false, follow: true },
    openGraph: { title, description, type: "article", url: `/r/${id}`, siteName: "TokenTrim" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function SharedReportPage({ params }: PageProps<"/r/[id]">) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-12 pb-24 sm:px-8 md:pt-16">
        <Suspense fallback={<p className="text-muted">Loading the report…</p>}>
          {params.then(({ id }) => (
            <SharedReport id={id} />
          ))}
        </Suspense>
      </main>
    </>
  );
}

async function SharedReport({ id }: { id: string }) {
  const report = await loadReport(id);
  if (!report) notFound();

  const pricesChanged = report.pricingVersion !== PRICES_CHECKED;

  return (
    <>
      <h1 className="font-narrow text-xl font-bold">A shared TokenTrim report</h1>
      <p className="mt-1 mb-10 text-muted">
        Made {formatDate(report.createdAt.slice(0, 10))} with prices checked on{" "}
        {formatDate(report.pricingVersion)}.
        {pricesChanged && " Prices have been updated since, so today's numbers may differ."}
      </p>
      <Report
        lines={report.inputs}
        result={report.result}
        pricesChecked={report.pricingVersion}
        meterlineAction={<CallMeterline reportId={report.id} />}
        actions={
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <EditCopy lines={report.inputs} />
            <Link
              href="/"
              className="min-h-11 py-2 font-medium underline decoration-2 underline-offset-4 hover:decoration-tape"
            >
              Price your own workload
            </Link>
          </div>
        }
      />
    </>
  );
}
