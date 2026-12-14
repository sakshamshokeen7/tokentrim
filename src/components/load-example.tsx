"use client";

import { useState, useSyncExternalStore } from "react";
import { EXAMPLE_DRAFTS, isBlank, type LineDraft } from "@/lib/workload/draft";
import { workloadStore } from "@/lib/workload/store";

const EXAMPLE = JSON.stringify(EXAMPLE_DRAFTS);

/**
 * Puts the example in place of whatever is in the form, so pressing it twice doesn't add it twice.
 * If that throws away something the visitor typed, they can put it back until they edit the example.
 */
export function LoadExample() {
  const drafts = useSyncExternalStore(
    workloadStore.subscribe,
    workloadStore.getSnapshot,
    workloadStore.getServerSnapshot,
  );
  const [replaced, setReplaced] = useState<LineDraft[]>();
  const canUndo = replaced !== undefined && JSON.stringify(drafts) === EXAMPLE;

  function load() {
    const before = workloadStore.getSnapshot();
    const ownWork = before.some((d) => !isBlank(d)) && JSON.stringify(before) !== EXAMPLE;
    workloadStore.replace(EXAMPLE_DRAFTS);
    setReplaced(ownWork ? before : undefined);
    document.getElementById("workload")?.focus();
  }

  function undo() {
    if (replaced) workloadStore.replace(replaced);
    setReplaced(undefined);
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={load}
        className="min-h-11 font-medium underline decoration-2 underline-offset-4 hover:decoration-tape"
      >
        Load this example into the form
      </button>
      <div role="status" className="empty:hidden">
        {canUndo && (
          <p className="flex flex-wrap items-baseline gap-x-3 text-muted">
            The example replaced what you had typed.
            <button
              type="button"
              onClick={undo}
              className="min-h-11 font-medium text-ink underline decoration-2 underline-offset-4 hover:decoration-tape"
            >
              Put mine back
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
