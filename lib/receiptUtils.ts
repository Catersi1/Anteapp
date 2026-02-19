/**
 * Receipt helpers: parse NTE, total per WO, week key for grouping.
 */
import type { Receipt } from "@/types/receipt";

/** Parse WO NTE string (e.g. "$850.00" or "850") to number. */
export function parseNte(nte: string | undefined): number {
  if (!nte || !nte.trim()) return 0;
  const cleaned = nte.replace(/[$,\s]/g, "");
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

/** Sum receipt amounts for a list (amount can be "$12.50" or "12.50"). */
export function sumReceiptAmounts(receipts: Receipt[]): number {
  return receipts.reduce((sum, r) => {
    const n = parseFloat(String(r.amount).replace(/[$,\s]/g, ""));
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);
}

/** Group receipts by workOrderId; return map of workOrderId -> { receipts, total }. */
export function groupReceiptsByWo(receipts: Receipt[]): Map<string, { receipts: Receipt[]; total: number }> {
  const map = new Map<string, Receipt[]>();
  for (const r of receipts) {
    const key = r.workOrderId || r.clientWoNumber || "unknown";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  }
  const result = new Map<string, { receipts: Receipt[]; total: number }>();
  map.forEach((recs, key) => {
    result.set(key, { receipts: recs, total: sumReceiptAmounts(recs) });
  });
  return result;
}

/** ISO week key (e.g. "2025-W07") for grouping by week. */
export function getWeekKey(dateStr: string): string {
  const d = new Date(dateStr);
  const start = new Date(d);
  start.setDate(d.getDate() - d.getDay());
  const y = start.getFullYear();
  const jan1 = new Date(y, 0, 1);
  const w = Math.ceil((((start.getTime() - jan1.getTime()) / 86400000) + jan1.getDay() + 1) / 7);
  return `${y}-W${String(w).padStart(2, "0")}`;
}
