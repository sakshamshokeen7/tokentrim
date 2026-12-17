import { visitorHash } from "@/lib/guard/ip";
import { createLeadSchema } from "@/lib/leads/lead";
import { getMailer } from "@/lib/leads/mailer";
import { getLeadStore } from "@/lib/leads/store";
import { getReportStore } from "@/lib/reports/store";
import { siteUrl } from "@/lib/site";

/** A full form with every optional field filled is well under 1 KB. */
const MAX_BODY_BYTES = 4_000;
/** Per IP. Enough for a person saving a few versions of their workload, too few for a script. */
const LEADS_PER_HOUR = 5;
const HOUR_MS = 60 * 60 * 1000;

const error = (status: number, message: string, headers?: HeadersInit) =>
  Response.json({ ok: false, error: message }, { status, headers });

/**
 * Saves an email against a report the visitor has already seen. The lead is stored first and
 * the email sent second, so a mail outage never loses a lead: the link is on screen either way.
 */
export async function POST(request: Request) {
  const leads = getLeadStore();
  const reports = getReportStore();
  if (!leads || !reports) return error(503, "Saving reports isn't set up on this server.");

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return error(413, "That's more than this form sends.");

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return error(400, "The request wasn't valid JSON.");
  }

  const parsed = createLeadSchema.safeParse(body);
  if (!parsed.success) {
    const badEmail = parsed.error.issues.some((issue) => issue.path[0] === "email");
    return error(400, badEmail ? "Enter an email address, like name@company.com." : "Something in the form doesn't look right.");
  }
  const { website, ...lead } = parsed.data;

  // Only bots see the honeypot field. Tell them it worked and save nothing.
  if (website) return Response.json({ ok: true, emailed: false, emailOn: false }, { status: 201 });

  const ipHash = visitorHash(request.headers);

  try {
    const recent = await leads.countSince(ipHash, new Date(Date.now() - HOUR_MS));
    if (recent >= LEADS_PER_HOUR) {
      return error(429, "You've sent this form several times in the last hour. Try again later.", { "Retry-After": "3600" });
    }
    if (!(await reports.get(lead.reportId))) return error(404, "We couldn't find that report. Get a new link and try again.");
    await leads.save({ ...lead, ipHash });
  } catch (err) {
    console.error(err);
    return error(502, "We couldn't save your email. Try again in a minute.");
  }

  let emailed = false;
  const mailer = getMailer();
  if (mailer) {
    try {
      await mailer.sendReportLink(lead.email, `${siteUrl()}/r/${lead.reportId}`);
      emailed = true;
    } catch (err) {
      console.error(err);
    }
  }

  // emailOn lets the page tell "we don't send email" apart from "this one didn't go through".
  return Response.json({ ok: true, emailed, emailOn: mailer !== null }, { status: 201 });
}
