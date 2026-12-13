import { buildReport, createReportSchema } from "@/lib/reports/report";
import { getReportStore } from "@/lib/reports/store";

/** Ten full workload lines come to about 4 KB; anything far bigger isn't from our form. */
const MAX_BODY_BYTES = 32_000;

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

  try {
    const id = await store.save(buildReport(parsed.data.lines));
    return Response.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    console.error(err);
    return error(502, "We couldn't save the report. Try again in a minute.");
  }
}
