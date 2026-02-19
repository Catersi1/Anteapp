/**
 * Web: generate Work Order Summary PDF and store in IndexedDB for office queue.
 */
import React from "react";
import { pdf } from "@react-pdf/renderer";
import { WorkOrderSummaryPdf } from "@/components/WorkOrderSummaryPdf";
import { db } from "./db";
import type { WorkOrder } from "@/types/workOrder";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      resolve(result.includes(",") ? result.split(",")[1]! : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export type PhotoDataUrl = { label: string; dataUrl: string };

export async function generateAndStoreSummaryPdf(
  workOrder: WorkOrder,
  photoDataUrls: PhotoDataUrl[],
  submittedBy?: string
): Promise<void> {
  const el = React.createElement(WorkOrderSummaryPdf, {
    workOrder,
    photoDataUrls,
    submittedBy,
  });
  const blob = await pdf(el as React.ReactElement).toBlob();
  const pdfBase64 = await blobToBase64(blob);
  await db.summary_pdfs.put({
    workOrderId: workOrder.id,
    pdfBase64,
    createdAt: new Date().toISOString(),
  });
}
