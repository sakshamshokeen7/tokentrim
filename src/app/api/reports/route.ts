import { visitorHash } from "@/lib/guard/ip";
import { getQuota } from "@/lib/guard/quota";
import { buildReport, createReportSchema } from "@/lib/reports/report";
import { getReportStore } from "@/lib/reports/store";

/** Ten full workload lines come to about 4 KB; anything far bigger isn't from our form. */
const MAX_BODY_BYTES = 32_000;
/** Per IP. High enough for an office behind one address, low enough to stop a script filling the table. */
const REPORTS_PER_HOUR = 20;
const HOUR_SECONDS = 60 * 60;

const error = (status: number, message: string) => Response.json({ ok: false, error: message }, { status });

/** Saves a report for sharing. Prices the workload again on the server and stores a snapshot. */
export async function POST(request: Request) {
  const store = getReportStore();
  if (!store) return error(503, "Sharing isn't set up on this server.");

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return error(413, "That workload is too large to save.");

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return error(400, "The request wasn't valid JSON.");
  }

  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) return error(400, "That workload doesn't look right. Calculate it again and retry.");

  if (!(await withinLimit(request))) {
    return Response.json(
      { ok: false, error: "A lot of reports have been saved from your network in the last hour. Try again later." },
      { status: 429, headers: { "Retry-After": String(HOUR_SECONDS) } },
    );
  }

  try {
    const id = await store.save(buildReport(parsed.data.lines));
    return Response.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    console.error(err);
    return error(502, "We couldn't save the report. Try again in a minute.");
  }
}

/** If the counter itself is down, let the save through: a stray row costs less than a broken share button. */
async function withinLimit(request: Request): Promise<boolean> {
  try {
    const quota = getQuota();
    return !quota || (await quota.take(`reports:${visitorHash(request.headers)}`, 1, REPORTS_PER_HOUR, HOUR_SECONDS));
  } catch (err) {
    console.error(err);
    return true;
  }
}
