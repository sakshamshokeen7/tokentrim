"use client";

import { useState } from "react";
import { savedReport, type ReportSaver } from "@/lib/reports/saver";
import { LeadForm } from "./lead-form";

/**
 * The call offer inside the yellow Meterline panel, shown when savings pass $1,000 a month.
 * The calculator passes a saver; a shared report page passes the id it already has.
 */
export function CallMeterline(props: { saveReport: ReportSaver } | { reportId: string }) {
  const [saveReport] = useState(() => ("reportId" in props ? savedReport(props.reportId) : props.saveReport));
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState<string>();

  if (email) {
    return (
      <p role="status" className="mt-6 max-w-prose text-lg font-semibold">
        Thanks. Meterline will email {email} to find a time, and they&apos;ll have this report in front of them.
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-6 min-h-12 rounded-md bg-[#17202a] px-6 text-lg font-semibold text-white hover:opacity-90"
      >
        Book a call with Meterline
      </button>
    );
  }

  return (
    <div className="mt-6 max-w-2xl rounded-md bg-surface p-6 text-ink sm:p-8">
      <LeadForm
        id="call"
        intent="call"
        title="Book a call with Meterline"
        intro="Leave your email and Meterline will get in touch to find a time. They'll see this report, so you won't have to explain your setup again."
        submitLabel="Request a call"
        saveReport={saveReport}
        onSaved={(lead) => setEmail(lead.email)}
        detailsOpen
        autoFocus
      />
    </div>
  );
}
