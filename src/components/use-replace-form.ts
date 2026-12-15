import { useState, useSyncExternalStore } from "react";
import { draftsKey, isBlank, type LineDraft } from "@/lib/workload/draft";
import { workloadStore } from "@/lib/workload/store";

/**
 * Replaces the whole form, so doing it twice doesn't add things twice. If that throws away
 * something the visitor typed, `undo` puts it back until they edit what replaced it.
 */
export function useReplaceForm() {
  const drafts = useSyncExternalStore(
    workloadStore.subscribe,
    workloadStore.getSnapshot,
    workloadStore.getServerSnapshot,
  );
  const [swap, setSwap] = useState<{ before: LineDraft[]; afterKey: string }>();

  return {
    replace(lines: LineDraft[]) {
      const before = workloadStore.getSnapshot();
      const afterKey = draftsKey(lines);
      const ownWork = before.some((d) => !isBlank(d)) && draftsKey(before) !== afterKey;
      workloadStore.replace(lines);
      setSwap(ownWork ? { before, afterKey } : undefined);
    },
    /** Undefined when there is nothing to put back. */
    undo:
      swap && draftsKey(drafts) === swap.afterKey
        ? () => {
            workloadStore.replace(swap.before);
            setSwap(undefined);
          }
        : undefined,
  };
}
