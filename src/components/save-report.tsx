"use client";

import { useRef, useState } from "react";
import type { ReportSaver } from "@/lib/reports/saver";
import { LeadForm, type SavedLead } from "./lead-form";

const SAVE = {
  intent: "save_report",
  title: "Save this report",
  intro: "Leave your email to keep these numbers. Your email and company are never shown on the report page.",
  submitLabel: "Save report",
} as const;

const PRICE_ALERT = {
  intent: "price_alert",
  title: "Tell me when prices drop for my stack",
  intro:
    "Leave your email to join the list for this workload. Alerts haven't started yet, so for now this saves your place. Your email and company are never shown on the report page.",
  submitLabel: "Join the list",
} as const;

interface SaveReportProps {
  saveReport: ReportSaver;
  /** The bill is already lean, so offer a price-drop signup instead of "save this report". */
  lean?: boolean;
}

/**
 * Two ways to keep a report: leave an email, or just take a link. Both use the same saver,
 * so the report is stored once, whichever comes first.
 */
export function SaveReport({ saveReport, lean = false }: SaveReportProps) {
  const [reportId, setReportId] = useState<string>();
  const [lead, setLead] = useState<SavedLead>();
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const linkRef = useRef<HTMLInputElement>(null);

  const url = reportId && `${window.location.origin}/r/${reportId}`;

  function saved(lead: SavedLead) {
    setLead(lead);
    setReportId(lead.reportId);
  }

  async function share() {
    setSharing(true);
    const reply = await saveReport();
    setSharing(false);
    if (!reply.ok) return setShareError(reply.error);
    setReportId(reply.id);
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
      {lead ? (
        <div role="status">
          <p className="font-narrow text-2xl font-bold wrap-anywhere">
            {lean ? `${lead.email} is on the list` : `Saved for ${lead.email}`}
          </p>
          <p className="mt-1 max-w-prose text-muted">
            {lean && "We've saved this workload with your email for when price alerts start. "}
            {lead.emailed
              ? "We've emailed you the link to this report."
              : lean
                ? "Until then, open the link below and press “Change these numbers” to price it again."
                : lead.emailOn
                  ? "We couldn't email this one, so keep the link below. It always opens this report."
                  : "We don't send emails yet, so keep the link below. It always opens this report."}
          </p>
        </div>
      ) : (
        <LeadForm
          id="save"
          {...(lean ? PRICE_ALERT : SAVE)}
          saveReport={saveReport}
          onSaved={saved}
        />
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
            disabled={sharing}
            className="min-h-12 rounded-md border-2 border-ink px-5 font-semibold hover:bg-ink hover:text-page disabled:opacity-60"
          >
            {sharing ? "Saving…" : "Just get a link to share"}
          </button>
          <p role="status" className="mt-2 max-w-prose text-muted">
            {shareError ?? "Saves your numbers and workload names to a page anyone with the link can open."}
          </p>
        </div>
      )}
    </div>
  );
}
