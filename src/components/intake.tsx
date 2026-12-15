"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { INTAKE_MAX_CHARS } from "@/lib/intake/limits";
import { postJson } from "@/lib/post-json";
import type { LineDraft } from "@/lib/workload/draft";
import { useReplaceForm } from "./use-replace-form";

const EXAMPLE =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** What we filled in, what we guessed and what is still missing. */
function summary(lines: LineDraft[]): string {
  const guesses = lines.reduce((n, l) => n + (l.estimated?.length ?? 0), 0);
  const missing = [
    lines.some((l) => !l.modelId) && "which model you use",
    lines.some((l) => !l.requests) && "how many requests you send",
  ].filter((part) => part !== false);
  return [
    `We filled in ${plural(lines.length, "workload")} below.`,
    guesses > 0 && `${plural(guesses, "value")} marked Estimated ${guesses === 1 ? "is our guess" : "are our guesses"}, so check those first.`,
    missing.length > 0 && `You didn't say ${missing.join(" or ")}, so add that too.`,
    "Nothing is priced until you press Calculate savings.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Describe the workload in plain English and have the form filled in for review. */
export function Intake() {
  const [text, setText] = useState("");
  const [reading, setReading] = useState(false);
  const [done, setDone] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLParagraphElement>(null);
  const { replace, undo } = useReplaceForm();

  // Puts the summary at the top of the screen with the filled-in form right under it.
  useEffect(() => {
    if (!done) return;
    resultRef.current?.focus({ preventScroll: true });
    resultRef.current?.scrollIntoView({ block: "start" });
  }, [done]);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reading) return;
    setDone(undefined);
    setFailure(undefined);
    if (!text.trim()) {
      setFailure("Write a sentence or two about what you run first.");
      boxRef.current?.focus();
      return;
    }
    setReading(true);
    const reply = await postJson<{ lines: LineDraft[] }>("/api/intake", { text });
    setReading(false);
    if (!reply.ok) return setFailure(reply.error);
    setDone(summary(reply.lines));
    replace(reply.lines);
  }

  return (
    <form onSubmit={submit} noValidate aria-labelledby="describe" className="mb-14">
      <h2 id="describe" className="font-narrow text-3xl font-bold">
        Describe it in your own words
      </h2>
      <p id="describe-note" className="mt-2 max-w-prose text-muted">
        We&apos;ll fill in the form for you to check. Google&apos;s Gemini reads your text, and Google may use it to improve
        its products, so leave out anything private. Prefer to type the numbers? Skip to the form below.
      </p>
      <textarea
        ref={boxRef}
        id="describe-text"
        aria-labelledby="describe"
        aria-describedby="describe-note"
        rows={4}
        maxLength={INTAKE_MAX_CHARS}
        placeholder={EXAMPLE}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="mt-5 block w-full rounded-md border border-field bg-surface px-4 py-3 text-base placeholder:text-muted"
      />
      <button
        type="submit"
        aria-disabled={reading}
        className="mt-4 min-h-12 rounded-md border-2 border-ink px-6 font-semibold hover:bg-surface aria-disabled:opacity-60"
      >
        {reading ? "Reading…" : "Fill in the form"}
      </button>
      <p role="status" className="mt-3 max-w-prose font-medium text-error empty:hidden">
        {failure ?? ""}
      </p>
      <div className="mt-3 max-w-prose empty:hidden">
        {done && (
          <p ref={resultRef} tabIndex={-1} className="scroll-mt-6 font-medium outline-none">
            {done}
          </p>
        )}
        {undo && (
          <p className="flex flex-wrap items-baseline gap-x-3 text-muted">
            This replaced what was in the form.
            <button
              type="button"
              onClick={() => {
                undo();
                setDone(undefined);
              }}
              className="min-h-11 font-medium text-ink underline decoration-2 underline-offset-4 hover:decoration-tape"
            >
              Put mine back
            </button>
          </p>
        )}
      </div>
    </form>
  );
}
