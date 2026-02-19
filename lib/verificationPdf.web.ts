import { pdf } from "@react-pdf/renderer";
import React from "react";
import { VerificationPdfDocument } from "@/components/VerificationPdfDocument";
import type { WorkOrder } from "@/types/workOrder";
import type { CustomerVerificationLineItem } from "@/types/workOrder";

export type VerificationPdfPayload = {
  workOrder: WorkOrder;
  lineItems: CustomerVerificationLineItem[];
  totalAmount: string;
  customerName: string;
  signatureDataUrl: string | null;
  signedAt: string;
};

export async function getVerificationPdfBlob(payload: VerificationPdfPayload): Promise<Blob> {
  const blob = await pdf(
    React.createElement(VerificationPdfDocument, payload)
  ).toBlob();
  return blob;
}
