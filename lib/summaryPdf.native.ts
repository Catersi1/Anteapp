/**
 * Native: no-op (summary PDF can be generated server-side or skipped).
 */
import type { WorkOrder } from "@/types/workOrder";

export type PhotoDataUrl = { label: string; dataUrl: string };

export async function generateAndStoreSummaryPdf(
  _workOrder: WorkOrder,
  _photoDataUrls: PhotoDataUrl[],
  _submittedBy?: string
): Promise<void> {
  // no-op on native; optional: generate and share file
}
