"use client";

import { EXAMPLE_DRAFTS } from "@/lib/workload/draft";
import { workloadStore } from "@/lib/workload/store";

export function LoadExample() {
  return (
    <button
      type="button"
      className="mt-4 min-h-11 font-medium underline decoration-2 underline-offset-4 hover:decoration-tape"
      onClick={() => {
        workloadStore.append(EXAMPLE_DRAFTS);
        document.getElementById("workload")?.focus();
      }}
    >
      Load this example into the form
    </button>
  );
}
