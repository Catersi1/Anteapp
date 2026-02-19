import type { WorkOrder } from "@/types/workOrder";
import { getWeekStart, getWeekEnd } from "./dashboardUtils";

export function getWorkedHours(wo: WorkOrder): number | null {
  const inAt = wo.checklist.clockedInAt;
  const outAt = wo.checklist.clockedOutAt;
  if (!inAt || !outAt) return null;
  const ms = new Date(outAt).getTime() - new Date(inAt).getTime();
  if (ms <= 0) return null;
  return ms / (1000 * 60 * 60);
}

export function formatHours(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function getActivityDate(wo: WorkOrder): string | undefined {
  return wo.submittedAt ?? wo.checklist.clockedOutAt ?? wo.checklist.clockedInAt ?? wo.checklist.arrivedAt;
}

export function getWorkOrdersInRange(orders: WorkOrder[], start: Date, end: Date): WorkOrder[] {
  const startTs = start.getTime();
  const endTs = end.getTime();
  return orders.filter((wo) => {
    const d = getActivityDate(wo);
    if (!d) return false;
    const ts = new Date(d).getTime();
    return ts >= startTs && ts <= endTs;
  });
}

export type HoursByTech = { tech: string; hours: number; count: number };

export function getHoursByTechThisWeek(orders: WorkOrder[]): HoursByTech[] {
  const now = new Date();
  const start = getWeekStart(now);
  const end = getWeekEnd(now);
  const weekOrders = getWorkOrdersInRange(orders, start, end);
  const byTech = new Map<string, { hours: number; count: number }>();
  for (const wo of weekOrders) {
    const tech = wo.submittedBy || "Unknown";
    const hrs = getWorkedHours(wo) ?? 0;
    const cur = byTech.get(tech) ?? { hours: 0, count: 0 };
    byTech.set(tech, { hours: cur.hours + hrs, count: cur.count + 1 });
  }
  return Array.from(byTech.entries())
    .map(([tech, v]) => ({ tech, hours: v.hours, count: v.count }))
    .sort((a, b) => b.hours - a.hours);
}

export function getHoursByTechThisMonth(orders: WorkOrder[]): HoursByTech[] {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const monthOrders = getWorkOrdersInRange(orders, start, end);
  const byTech = new Map<string, { hours: number; count: number }>();
  for (const wo of monthOrders) {
    const tech = wo.submittedBy || "Unknown";
    const hrs = getWorkedHours(wo) ?? 0;
    const cur = byTech.get(tech) ?? { hours: 0, count: 0 };
    byTech.set(tech, { hours: cur.hours + hrs, count: cur.count + 1 });
  }
  return Array.from(byTech.entries())
    .map(([tech, v]) => ({ tech, hours: v.hours, count: v.count }))
    .sort((a, b) => b.hours - a.hours);
}

/** One row per WO for payroll: hours from Clock In → Clock Out; overtime if that tech's day total > 8 hrs */
export type PayrollRow = {
  tech: string;
  date: string; // YYYY-MM-DD
  clientWoNumber: string;
  hours: number;
  isOvertime: boolean;
};

function toDateKey(d: Date): string {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

export function getPayrollRowsForWeek(orders: WorkOrder[]): PayrollRow[] {
  const start = getWeekStart(new Date());
  const end = getWeekEnd(new Date());
  const weekOrders = getWorkOrdersInRange(orders, start, end);
  const rows: PayrollRow[] = [];
  const dayTotalsByTech = new Map<string, number>(); // key: "tech|date"

  for (const wo of weekOrders) {
    const tech = wo.submittedBy || "Unknown";
    const hrs = getWorkedHours(wo);
    if (hrs == null || hrs <= 0) continue;
    const inAt = wo.checklist.clockedInAt;
    const dateKey = inAt ? toDateKey(new Date(inAt)) : toDateKey(new Date(wo.checklist.clockedOutAt!));
    const key = `${tech}|${dateKey}`;
    const cur = dayTotalsByTech.get(key) ?? 0;
    dayTotalsByTech.set(key, cur + hrs);
    rows.push({
      tech,
      date: dateKey,
      clientWoNumber: wo.clientWoNumber,
      hours: hrs,
      isOvertime: false, // set below
    });
  }

  // Mark overtime: for each row, if tech+date total > 8 then isOvertime = true
  for (const row of rows) {
    const key = `${row.tech}|${row.date}`;
    row.isOvertime = (dayTotalsByTech.get(key) ?? 0) > 8;
  }

  rows.sort((a, b) => {
    if (a.tech !== b.tech) return a.tech.localeCompare(b.tech);
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.clientWoNumber.localeCompare(b.clientWoNumber);
  });
  return rows;
}

/** Completions (completed_billed) per day for the last N days. For line chart. */
export type CompletionsByDay = { dateKey: string; label: string; count: number };

export function getCompletionsByDay(orders: WorkOrder[], lastNDays: number = 7): CompletionsByDay[] {
  const today = new Date();
  const result: { dateKey: string; label: string; count: number }[] = [];
  for (let i = lastNDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateKey = toDateKey(d);
    const label = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
    const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
    const count = orders.filter((wo) => {
      if (wo.completionStatus !== "completed_billed") return false;
      const signedAt = wo.customerVerification?.signedAt ?? wo.submittedAt;
      if (!signedAt) return false;
      const ts = new Date(signedAt).getTime();
      return ts >= dayStart && ts <= dayEnd;
    }).length;
    result.push({ dateKey, label, count });
  }
  return result;
}

/** Trade breakdown: lighting vs other (by involvesLighting). For pie chart. */
export function getTradesBreakdown(orders: WorkOrder[]): { name: string; value: number }[] {
  let lighting = 0;
  let other = 0;
  for (const wo of orders) {
    if (wo.involvesLighting) lighting++;
    else other++;
  }
  return [
    { name: "Lighting", value: lighting },
    { name: "Other", value: other },
  ].filter((x) => x.value > 0);
}
