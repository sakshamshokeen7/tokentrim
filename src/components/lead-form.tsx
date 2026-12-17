"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { LEAD_LIMITS, SPEND_BANDS, type LeadIntent } from "@/lib/leads/options";
import { postJson } from "@/lib/post-json";
import type { ReportSaver } from "@/lib/reports/saver";
import { controlClass, Field, TextField } from "./fields";

/** Catches typos like a missing @. The server checks properly. */
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const emptyForm = { email: "", company: "", role: "", spendBand: "", website: "" };

export interface SavedLead {
  email: string;
  emailed: boolean;
  /** Sending is set up, so emailed: false means this one failed. */
  emailOn: boolean;
  reportId: string;
}

interface LeadFormProps {
  /** Prefix for element ids, so two forms can be on one page. */
  id: string;
  intent: LeadIntent;
  title: string;
  intro: string;
  submitLabel: string;
  saveReport: ReportSaver;
  onSaved: (lead: SavedLead) => void;
  /** Show company, role and spend straight away instead of behind a toggle. */
  detailsOpen?: boolean;
  /** Put the cursor in the email field on mount, for forms opened by a button. */
  autoFocus?: boolean;
}

/** Email plus optional company, role and spend band. Saves the report first, then the lead. */
export function LeadForm({
  id,
  intent,
  title,
  intro,
  submitLabel,
  saveReport,
  onSaved,
  detailsOpen = false,
  autoFocus = false,
}: LeadFormProps) {
  const [form, setForm] = useState(emptyForm);
  const [emailError, setEmailError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string>();
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) emailRef.current?.focus();
  }, [autoFocus]);

  const set = (field: keyof typeof emptyForm) => (value: string) => setForm((f) => ({ ...f, [field]: value }));

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = form.email.trim();
    if (!LOOKS_LIKE_EMAIL.test(email)) {
      setEmailError("Enter an email address, like name@company.com.");
      emailRef.current?.focus();
      return;
    }
    setEmailError(undefined);
    setFailure(undefined);
    setSending(true);

    const report = await saveReport();
    const reply = report.ok
      ? await postJson<{ emailed: boolean; emailOn: boolean }>("/api/leads", {
          reportId: report.id,
          email,
          company: form.company,
          role: form.role,
          spendBand: form.spendBand || undefined,
          intent,
          website: form.website,
        })
      : report;
    setSending(false);

    if (!reply.ok) return setFailure(reply.error);
    if (report.ok) onSaved({ email, emailed: reply.emailed, emailOn: reply.emailOn, reportId: report.id });
  }

  const optional = detailsOpen ? " (optional)" : "";
  const details = (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField
        id={`${id}-company`}
        label={`Company${optional}`}
        autoComplete="organization"
        maxLength={LEAD_LIMITS.company}
        value={form.company}
        onChange={set("company")}
      />
      <TextField
        id={`${id}-role`}
        label={`Your role${optional}`}
        autoComplete="organization-title"
        maxLength={LEAD_LIMITS.role}
        value={form.role}
        onChange={set("role")}
      />
      <div className="sm:col-span-2">
        <Field id={`${id}-spend`} label={`Monthly LLM spend${optional}`}>
          {() => (
            <select
              id={`${id}-spend`}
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
  );

  return (
    <form onSubmit={submit} noValidate aria-labelledby={`${id}-title`} className="relative">
      <h3 id={`${id}-title`} className="font-narrow text-2xl font-bold">
        {title}
      </h3>
      <p className="mt-1 max-w-prose text-muted">{intro}</p>

      <div className="mt-5 grid gap-5">
        <Field id={`${id}-email`} label="Email" error={emailError}>
          {(describedBy) => (
            <input
              ref={emailRef}
              id={`${id}-email`}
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

        {detailsOpen ? (
          details
        ) : (
          <details>
            <summary className="min-h-11 cursor-pointer py-2.5 font-medium underline decoration-2 underline-offset-4 hover:decoration-tape">
              Add your company, role and spend (optional)
            </summary>
            <div className="mt-3">{details}</div>
          </details>
        )}
      </div>

      {/* Off screen and skipped by keyboard and screen readers. Only bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[10000px] size-px overflow-hidden">
        <label htmlFor={`${id}-website`}>Leave this empty</label>
        <input
          id={`${id}-website`}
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
        {sending ? "Sending…" : submitLabel}
      </button>
      <p role="status" className="mt-2 font-medium text-error empty:hidden">
        {failure ?? ""}
      </p>
    </form>
  );
}
