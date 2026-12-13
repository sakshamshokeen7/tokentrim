import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { formatUsd } from "@/lib/format";
import { loadReport } from "@/lib/reports/load";

export const alt = "TokenTrim report: what this team could save on its LLM bill";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Light theme from globals.css; images don't follow the viewer's colour scheme.
const PAGE = "#f0f3f5";
const INK = "#17202a";
const MUTED = "#4d5a67";
const TAPE = "#ffc61a";

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [report, bold, medium] = await Promise.all([
    loadReport(id),
    font("Archivo-Bold.woff"),
    font("Archivo-Medium.woff"),
  ]);

  const totals = report?.result.totals;
  const keep = totals && totals.baselineMonthly > 0 ? totals.selfServeMonthly / totals.baselineMonthly : 1;
  const lean = report?.result.outcome === "already_efficient";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: PAGE,
          color: INK,
          fontFamily: "Archivo",
        }}
      >
        <div style={{ fontSize: 34, fontWeight: 700 }}>TokenTrim</div>

        {totals ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 40, fontWeight: 500 }}>
              {lean ? "This LLM bill is already lean" : "This team could save"}
            </div>
            <div style={{ fontSize: 136, fontWeight: 700, lineHeight: 1, marginTop: 8 }}>
              {lean ? `${formatUsd(totals.baselineMonthly)}/mo` : `${formatUsd(totals.annualSavings)}/yr`}
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 72, fontWeight: 700 }}>Find out what your LLM bill should be</div>
        )}

        <div style={{ display: "flex", flexDirection: "column" }}>
          {/* The tape: the part you keep paying stays yellow, the trimmed part is just the outline. */}
          <div style={{ display: "flex", height: 56, border: `3px solid ${INK}`, borderRadius: 6, background: PAGE }}>
            <div style={{ width: `${Math.max(keep, 0.02) * 100}%`, background: TAPE, borderRight: `3px solid ${INK}` }} />
          </div>
          {totals && (
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, fontSize: 30, color: MUTED }}>
              <span>{formatUsd(totals.selfServeMonthly)} a month is enough</span>
              <span>{formatUsd(totals.baselineMonthly)} today</span>
            </div>
          )}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Archivo", data: bold, weight: 700, style: "normal" },
        { name: "Archivo", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
