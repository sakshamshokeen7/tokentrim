"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore, type SubmitEvent } from "react";
import { PRICES_CHECKED } from "@/lib/catalog";
import type { ReportResult, WorkloadLine } from "@/lib/engine";
import { reportSaver, type ReportSaver } from "@/lib/reports/saver";
import { draftsKey, MAX_LINES, parseDraft, REQUIRED_FIELDS } from "@/lib/workload/draft";
import { workloadStore } from "@/lib/workload/store";
import { LineEditor } from "./line-editor";

interface Estimate {
  lines: WorkloadLine[];
  result: ReportResult;
  /** The form as it was when this was calculated, to spot later edits. */
  formKey: string;
  /** Stores this estimate as a report the first time someone shares it, saves it or asks for a call. */
  saveReport: ReportSaver;
}

/**
 * The engine and the results view load on first use, not with the page: nobody needs
 * them until they press Calculate, and leaving them out keeps the page quick to start.
 */
const loadEngine = () => import("@/lib/engine");
const loadReport = () => import("./report");
const loadSaveReport = () => import("./save-report");
const loadCallMeterline = () => import("./call-meterline");
const Report = dynamic(() => loadReport().then((m) => m.Report));
const SaveReport = dynamic(() => loadSaveReport().then((m) => m.SaveReport));
const CallMeterline = dynamic(() => loadCallMeterline().then((m) => m.CallMeterline));

/** Starts the downloads early, as soon as someone touches the form. */
let preloaded = false;
function preload() {
  if (preloaded) return;
  preloaded = true;
  void loadEngine();
  void loadReport();
  void loadSaveReport();
  void loadCallMeterline();
}

/** Focus a control that React is about to render. */
const focusSoon = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());

export function Calculator() {
  const drafts = useSyncExternalStore(
    workloadStore.subscribe,
    workloadStore.getSnapshot,
    workloadStore.getServerSnapshot,
  );
  const [showErrors, setShowErrors] = useState(false);
  const [offline, setOffline] = useState(false);
  const [estimate, setEstimate] = useState<Estimate>();
  const resultsRef = useRef<HTMLElement>(null);

  const parsed = drafts.map(parseDraft);
  const invalidCount = parsed.filter((p) => !p.ok).length;
  const formKey = draftsKey(drafts);

  useEffect(() => {
    if (!estimate) return;
    resultsRef.current?.focus({ preventScroll: true });
    resultsRef.current?.scrollIntoView({ block: "start" });
  }, [estimate]);

  async function calculate(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const firstInvalid = parsed.findIndex((p) => !p.ok);
    if (firstInvalid !== -1) {
      setShowErrors(true);
      const bad = parsed[firstInvalid];
      const field = bad.ok ? undefined : REQUIRED_FIELDS.find((f) => bad.errors[f]);
      if (field) focusSoon(`${drafts[firstInvalid].id}-${field}`);
      return;
    }

    const lines = parsed.flatMap((p) => (p.ok ? [p.line] : []));
    setShowErrors(false);
    let engine;
    try {
      [engine] = await Promise.all([loadEngine(), loadReport()]);
    } catch {
      preloaded = false; // let the next click try the download again
      setOffline(true);
      return;
    }
    setOffline(false);
    const { analyzeWorkload } = engine;
    setEstimate({ lines, result: analyzeWorkload(lines), formKey, saveReport: reportSaver(lines) });
  }

  function addLine() {
    setShowErrors(false);
    focusSoon(`${workloadStore.add()}-modelId`);
  }

  return (
    <>
      <form onSubmit={calculate} onFocus={preload} onPointerDown={preload} noValidate aria-labelledby="workload">
        <h2 id="workload" tabIndex={-1} className="font-narrow scroll-mt-6 text-3xl font-bold">
          What do you run?
        </h2>
        <p className="mt-2 max-w-prose text-muted">
          Add one entry for each job you send to a model. Rough numbers are fine. They stay in this browser.
        </p>

        <div className="mt-6 grid gap-4">
          {drafts.map((draft, i) => {
            const p = parsed[i];
            return (
              <LineEditor
                key={draft.id}
                draft={draft}
                position={i + 1}
                errors={showErrors && !p.ok ? p.errors : {}}
                onChange={(patch) => workloadStore.update(draft.id, patch)}
                onRemove={
                  drafts.length > 1
                    ? () => {
                        workloadStore.remove(draft.id);
                        focusSoon("workload");
                      }
                    : undefined
                }
              />
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button
            type="submit"
            className="min-h-12 rounded-md bg-ink px-6 text-lg font-semibold text-page hover:opacity-90"
          >
            Calculate savings
          </button>
          {drafts.length < MAX_LINES && (
            <button
              type="button"
              onClick={addLine}
              className="min-h-11 font-medium underline decoration-2 underline-offset-4 hover:decoration-tape"
            >
              Add another workload
            </button>
          )}
        </div>
        <p role="status" className="mt-3 font-medium text-error empty:hidden">
          {showErrors && invalidCount > 0
            ? `Fix the highlighted fields in ${invalidCount === 1 ? "1 workload" : `${invalidCount} workloads`} to see your savings.`
            : offline
              ? "We couldn't load the calculator. Check your connection and try again."
              : ""}
        </p>
      </form>

      {estimate && (
        <section
          ref={resultsRef}
          tabIndex={-1}
          aria-labelledby="results"
          className="mt-20 scroll-mt-6 outline-none"
        >
          {estimate.formKey !== formKey && (
            <p role="status" className="mb-6 rounded-md border border-ink px-4 py-3 font-medium">
              You&apos;ve changed your workload since this estimate. Calculate again to update it.
            </p>
          )}
          <Report
            lines={estimate.lines}
            result={estimate.result}
            pricesChecked={PRICES_CHECKED}
            actions={
              <SaveReport
                key={estimate.formKey}
                saveReport={estimate.saveReport}
                lean={estimate.result.outcome === "already_efficient"}
              />
            }
            meterlineAction={<CallMeterline key={estimate.formKey} saveReport={estimate.saveReport} />}
          />
        </section>
      )}
    </>
  );
}
