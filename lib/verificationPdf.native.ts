import type { WorkOrder } from "@/types/workOrder";
import type { CustomerVerificationLineItem } from "@/types/workOrder";
import { BRAND } from "@/lib/branding";

export type VerificationPdfPayload = {
  workOrder: WorkOrder;
  lineItems: CustomerVerificationLineItem[];
  totalAmount: string;
  customerName: string;
  signatureDataUrl: string | null;
  signedAt: string;
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function getVerificationPdfHtml(payload: VerificationPdfPayload): string {
  const { workOrder, lineItems, totalAmount, customerName, signatureDataUrl, signedAt } = payload;
  const beforePhotos = workOrder.checklist?.beforePhotos ?? [];
  const afterPhotos = workOrder.checklist?.afterPhotos ?? [];
  const photoUrls = [...beforePhotos, ...afterPhotos].slice(0, 6);

  const rows = lineItems
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.description)}</td><td style="text-align:right">${escapeHtml(item.amount)}</td></tr>`
    )
    .join("");

  const photoImgs = photoUrls
    .map((src) => {
      const url = src?.startsWith("data:") ? src : src ? `file://${src}` : "";
      return url ? `<img src="${url}" style="width:30%;height:80px;object-fit:cover;border:1px solid #e2e8f0;" alt="" />` : "";
    })
    .join("");

  const sigBlock = signatureDataUrl
    ? `<img src="${signatureDataUrl}" alt="Signature" style="max-width:200px;max-height:60px;" />`
    : "<p>Signature on file</p>";

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 24px; color: #0f172a; }
    h1 { font-size: 18px; margin-bottom: 4px; }
    .subtitle { color: #64748b; font-size: 11px; margin-bottom: 20px; }
    h2 { font-size: 12px; font-weight: bold; margin: 16px 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 6px 0; text-align: left; }
    .total { font-weight: bold; font-size: 12px; margin-top: 8px; }
    .photos { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
    .signature-box { margin-top: 16px; padding: 12px; border: 1px solid #cbd5e1; min-height: 60px; }
    .footer { margin-top: 24px; font-size: 9px; color: #94a3b8; }
  </style>
</head>
<body>
  <h1>Customer Verification</h1>
  <p class="subtitle">WO# ${escapeHtml(workOrder.clientWoNumber)} · ${escapeHtml(workOrder.title)} · ${escapeHtml(workOrder.location)}</p>

  <h2>Services & Charges</h2>
  <table>
    <tbody>${rows}</tbody>
  </table>
  <p class="total">Total: ${escapeHtml(totalAmount)}</p>

  <h2>Before / After Photos</h2>
  <div class="photos">${photoImgs || "<p>No photos</p>"}</div>

  <h2>Customer Approval</h2>
  <p>Signed by: ${escapeHtml(customerName)}</p>
  <p>Date: ${new Date(signedAt).toLocaleString()}</p>
  <div class="signature-box">${sigBlock}</div>

  <p class="footer">${escapeHtml(BRAND.footerTagline)} — This document certifies customer approval of work performed. Generated ${new Date().toLocaleString()}.</p>
</body>
</html>
  `.trim();
}
