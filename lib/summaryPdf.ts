/**
 * Generate and store Work Order Summary PDF (web: IndexedDB; native: no-op).
 */
import { Platform } from "react-native";
import type { WorkOrder } from "@/types/workOrder";

export type PhotoDataUrl = { label: string; dataUrl: string };

const impl = Platform.OS === "web" ? require("./summaryPdf.web") : require("./summaryPdf.native");

export const generateAndStoreSummaryPdf = impl.generateAndStoreSummaryPdf as (
  workOrder: WorkOrder,
  photoDataUrls: PhotoDataUrl[],
  submittedBy?: string
) => Promise<void>;
