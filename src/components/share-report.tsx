"use client";

import { useRef, useState } from "react";
import type { WorkloadLine } from "@/lib/engine";

type State =
  | { step: "idle" }
  | { step: "saving" }
  | { step: "saved"; url: string; copied?: boolean }
  | { step: "failed"; message: string };

/** Saves the report on the first click and shows a link to it. */
export function ShareReport({ lines }: { lines: WorkloadLine[] }) {
  const [state, setState] = useState<State>({ step: "idle" });
  const linkRef = useRef<HTMLInputElement>(null);

  async function save() {
    setState({ step: "saving" });
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines }),
      });
      const data = (await res.json()) as { ok: true; id: string } | { ok: false; error: string };
      if (!data.ok) return setState({ step: "failed", message: data.error });
      setState({ step: "saved", url: `${window.location.origin}/r/${data.id}` });
      requestAnimationFrame(() => linkRef.current?.select());
    } catch {
      setState({ step: "failed", message: "We couldn't reach the server. Check your connection and try again." });
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setState({ step: "saved", url, copied: true });
    } catch {
      linkRef.current?.select();
    }
  }

  if (state.step === "saved") {
    return (
      <div className="max-w-2xl">
        <label htmlFor="share-link" className="font-medium">
          Your report is saved. Anyone with this link can see it:
        </label>
        <div className="mt-2 flex flex-wrap gap-3">
          <input
            ref={linkRef}
            id="share-link"
            readOnly
            value={state.url}
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-12 min-w-0 flex-1 basis-64 rounded-md border border-line bg-surface px-3"
          />
          <button
            type="button"
            onClick={() => copy(state.url)}
            className="min-h-12 rounded-md bg-ink px-5 font-semibold text-page hover:opacity-90"
          >
            Copy link
          </button>
        </div>
        <p role="status" className="mt-2 text-muted">
          {state.copied ? "Copied." : ""}
        </p>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={save}
        disabled={state.step === "saving"}
        className="min-h-12 rounded-md border-2 border-ink px-5 font-semibold hover:bg-ink hover:text-page disabled:opacity-60"
      >
        {state.step === "saving" ? "Saving…" : "Get a link to share"}
      </button>
      <p role="status" className="mt-2 max-w-prose text-muted">
        {state.step === "failed"
          ? state.message
          : "Saves these numbers to a page anyone with the link can open. Nothing else about you is saved."}
      </p>
    </div>
  );
}
