"use client";

import { useRouter } from "next/navigation";
import type { WorkloadLine } from "@/lib/engine";
import { draftFromLine } from "@/lib/workload/draft";
import { workloadStore } from "@/lib/workload/store";

/** Opens the calculator with this report's workload, ready to change. */
export function EditCopy({ lines }: { lines: WorkloadLine[] }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        workloadStore.replace(lines.map(draftFromLine));
        router.push("/#workload");
      }}
      className="min-h-12 rounded-md bg-ink px-5 font-semibold text-page hover:opacity-90"
    >
      Change these numbers
    </button>
  );
}
