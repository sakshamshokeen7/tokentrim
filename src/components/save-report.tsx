"use client";

import { useRef, useState, type SubmitEvent } from "react";
import type { WorkloadLine } from "@/lib/engine";
import { LEAD_LIMITS, SPEND_BANDS } from "@/lib/leads/options";
import { controlClass, Field, TextField } from "./fields";

type Reply<T> = ({ ok: true } & T) | { ok: false; error: string };

const OFFLINE = "We couldn't reach the server. Check your connection and try again.";
/** Catches typos like a missing @. The server checks properly. */
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function postJson<T>(url: string, body: unknown): Promise<Reply<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await res.json()) as Reply<T>;
  } catch {
    return { ok: false, error: OFFLINE };
  }
}

type LeadState =
  | { step: "idle" }
  | { step: "sending" }
  | { step: "failed"; message: string }
  | { step: "done"; email: string; emailed: boolean };

const emptyForm = { email: "", company: "", role: "", spendBand: "", website: "" };

/**
 * Two ways to keep a report: leave an email, or just take a link. Both save the same
 * report, once, the first time either is used.
 */
export function SaveReport({ lines }: { lines: WorkloadLine[] }) {
  const [reportId, setReportId] = useState<string>();
  const [form, setForm] = useState(emptyForm);
  const [emailError, setEmailError] = useState<string>();
  const [lead, setLead] = useState<LeadState>({ step: "idle" });
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const reportRequest = useRef<Promise<Reply<{ id: string }>>>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);

  const sending = lead.step === "sending";
  // Held back while the email is saving, so the panel changes once, not twice.
  const url = reportId && !sending && `${window.location.origin}/r/${reportId}`;
  const set = (field: keyof typeof emptyForm) => (value: string) => setForm((f) => ({ ...f, [field]: value }));

  function saveReport() {
    reportRequest.current ??= postJson<{ id: string }>("/api/reports", { lines }).then((reply) => {
      if (reply.ok) setReportId(reply.id);
      else reportRequest.current = null;
      return reply;
    });
    return reportRequest.current;
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = form.email.trim();
    if (!LOOKS_LIKE_EMAIL.test(email)) {
      setEmailError("Enter an email address, like name@company.com.");
      emailRef.current?.focus();
      return;
    }
    setEmailError(undefined);
    setLead({ step: "sending" });

    const report = await saveReport();
    if (!report.ok) return setLead({ step: "failed", message: report.error });

    const reply = await postJson<{ emailed: boolean }>("/api/leads", {
      reportId: report.id,
      email,
      company: form.company,
      role: form.role,
      spendBand: form.spendBand || undefined,
      website: form.website,
    });
    if (!reply.ok) return setLead({ step: "failed", message: reply.error });
    setLead({ step: "done", email, emailed: reply.emailed });
  }

  async function share() {
    setSharing(true);
    const reply = await saveReport();
    setSharing(false);
    if (!reply.ok) return setShareError(reply.error);
    requestAnimationFrame(() => linkRef.current?.select());
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      linkRef.current?.select();
    }
  }

  return (
    <div className="grid max-w-2xl gap-10 rounded-lg border border-line p-6 sm:p-8">
      {lead.step === "done" ? (
        <div role="status">
          <p className="font-narrow text-2xl font-bold">Saved for {lead.email}</p>
          <p className="mt-1 max-w-prose text-muted">
            {lead.emailed
              ? "We've emailed you the link as well."
              : "We don't send emails yet, so keep the link below. It always opens this report."}
          </p>
        </div>
      ) : (
        <form onSubmit={submit} noValidate aria-labelledby="save-report" className="relative">
          <h3 id="save-report" className="font-narrow text-2xl font-bold">
            Save this report
          </h3>
          <p className="mt-1 max-w-prose text-muted">
            Leave your email to keep these numbers. Your email and company are never shown on the report page.
          </p>

          <div className="mt-5 grid gap-5">
            <Field id="lead-email" label="Email" error={emailError}>
              {(describedBy) => (
                <input
                  ref={emailRef}
                  id="lead-email"
                  type="email"
                  autoComplete="email"
                  maxLength={LEAD_LIMITS.email}
                  value={form.email}
                  aria-invalid={emailError ? true : undefined}
                  aria-describedby={describedBy}
                  onChange={(e) => set("email")(e.target.value)}
                  className={controlClass}
                />
              )}
            </Field>

            <details className="group">
              <summary className="min-h-11 cursor-pointer py-2.5 font-medium underline decoration-2 underline-offset-4 hover:decoration-tape">
                Add your company, role and spend (optional)
              </summary>
              <div className="mt-3 grid gap-5 sm:grid-cols-2">
                <TextField
                  id="lead-company"
                  label="Company"
                  autoComplete="organization"
                  maxLength={LEAD_LIMITS.company}
                  value={form.company}
                  onChange={set("company")}
                />
                <TextField
                  id="lead-role"
                  label="Your role"
                  autoComplete="organization-title"
                  maxLength={LEAD_LIMITS.role}
                  value={form.role}
                  onChange={set("role")}
                />
                <div className="sm:col-span-2">
                  <Field id="lead-spend" label="Monthly LLM spend">
                    {() => (
                      <select
                        id="lead-spend"
                        value={form.spendBand}
                        onChange={(e) => set("spendBand")(e.target.value)}
                        className={controlClass}
                      >
                        <option value="">Prefer not to say</option>
                        {Object.entries(SPEND_BANDS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    )}
                  </Field>
                </div>
              </div>
            </details>
          </div>

          {/* Off screen and skipped by keyboard and screen readers. Only bots fill it in. */}
          <div aria-hidden="true" className="absolute -left-[10000px] size-px overflow-hidden">
            <label htmlFor="lead-website">Leave this empty</label>
            <input
              id="lead-website"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(e) => set("website")(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={sending}
            className="mt-6 min-h-12 rounded-md bg-ink px-6 font-semibold text-page hover:opacity-90 disabled:opacity-60"
          >
            {sending ? "Saving…" : "Save report"}
          </button>
          <p role="status" className="mt-2 font-medium text-error empty:hidden">
            {lead.step === "failed" ? lead.message : ""}
          </p>
        </form>
      )}

      {url ? (
        <div>
          <label htmlFor="share-link" className="font-medium">
            Anyone with this link can see the report:
          </label>
          <div className="mt-2 flex flex-wrap gap-3">
            <input
              ref={linkRef}
              id="share-link"
              readOnly
              value={url}
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-12 min-w-0 flex-1 basis-64 rounded-md border border-line bg-surface px-3"
            />
            <button
              type="button"
              onClick={() => copy(url)}
              className="min-h-12 rounded-md border-2 border-ink px-5 font-semibold hover:bg-ink hover:text-page"
            >
              Copy link
            </button>
          </div>
          <p role="status" className="mt-2 text-muted">
            {copied ? "Copied." : ""}
          </p>
        </div>
      ) : (
        <div>
          <button
            type="button"
            onClick={share}
            disabled={sharing || sending}
            className="min-h-12 rounded-md border-2 border-ink px-5 font-semibold hover:bg-ink hover:text-page disabled:opacity-60"
          >
            {sharing ? "Saving…" : "Just get a link to share"}
          </button>
          <p role="status" className="mt-2 max-w-prose text-muted">
            {shareError ?? "Saves only the numbers, to a page anyone with the link can open."}
          </p>
        </div>
      )}
    </div>
  );
}
