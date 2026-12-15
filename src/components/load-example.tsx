"use client";

import { EXAMPLE_DRAFTS } from "@/lib/workload/draft";
import { useReplaceForm } from "./use-replace-form";

const linkClass = "min-h-11 font-medium underline decoration-2 underline-offset-4 hover:decoration-tape";

export function LoadExample() {
  const { replace, undo } = useReplaceForm();

  function load() {
    replace(EXAMPLE_DRAFTS);
    document.getElementById("workload")?.focus();
  }

  return (
    <div className="mt-4">
      <button type="button" onClick={load} className={linkClass}>
        Load this example into the form
      </button>
      <div role="status" className="empty:hidden">
        {undo && (
          <p className="flex flex-wrap items-baseline gap-x-3 text-muted">
            The example replaced what you had typed.
            <button type="button" onClick={undo} className={`${linkClass} text-ink`}>
              Put mine back
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
