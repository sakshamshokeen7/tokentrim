import { cache } from "react";
import { isReportId } from "./id";
import { getReportStore } from "./store";

/** One lookup per request, shared by the page, its metadata and its preview image. */
export const loadReport = cache(async (id: string) => {
  if (!isReportId(id)) return null;
  return (await getReportStore()?.get(id)) ?? null;
});
