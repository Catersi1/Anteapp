/**
 * Queue view: priority tiers, arrive-by countdown, sort by urgency (and distance when available).
 */
import type { WorkOrder, WorkOrderPriority } from "@/types/workOrder";

/** Priority tier label and color for UI. P5 red, P6 orange, P8/P9 yellow, P10+ green/gray. */
export const PRIORITY_TIERS: Record<string, { label: string; color: string; bgColor: string; order: number }> = {
  P5:  { label: "P5 · 48hrs",   color: "#fef2f2", bgColor: "#dc2626", order: 0 },
  P6:  { label: "P6 · 72hrs",  color: "#fff7ed", bgColor: "#ea580c", order: 1 },
  P8:  { label: "P8 · 10 days", color: "#fefce8", bgColor: "#ca8a04", order: 2 },
  P9:  { label: "P9 · 12 days", color: "#fefce8", bgColor: "#eab308", order: 3 },
  P10: { label: "P10 · 14 days", color: "#f0fdf4", bgColor: "#16a34a", order: 4 },
  P14: { label: "P14 · 21 days", color: "#f0fdf4", bgColor: "#15803d", order: 5 },
};

export function getPriorityTier(priority?: WorkOrderPriority | null) {
  const p = (priority ?? "P10").toString().toUpperCase();
  return PRIORITY_TIERS[p] ?? { label: p || "—", color: "#f1f5f9", bgColor: "#64748b", order: 4 };
}

/** Arrive-by countdown from dueDate (ISO). Returns "Overdue", "Due in Xd Xh", or "Due today". */
export function getArriveByCountdown(dueDate?: string | null): string {
  if (!dueDate) return "—";
  const due = new Date(dueDate).getTime();
  const now = Date.now();
  const ms = due - now;
  const days = Math.floor(ms / (24 * 60 * 60 * 1000));
  const hours = Math.floor((ms % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  if (ms < 0) return "Overdue";
  if (days === 0) return hours <= 0 ? "Due today" : `Due in ${hours}h`;
  if (days === 1) return `Due in 1d ${hours}h`;
  return `Due in ${days}d`;
}

/** Sort key for urgency: lower = more urgent (priority order, then due date). */
export function getUrgencySortKey(wo: WorkOrder): number {
  const tier = getPriorityTier(wo.priority);
  const due = wo.dueDate ? new Date(wo.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
  return tier.order * 1e10 + due;
}

/** Sort work orders by urgency (priority then due), then by id for stability. */
export function sortByUrgency(orders: WorkOrder[]): WorkOrder[] {
  return [...orders].sort((a, b) => {
    const ka = getUrgencySortKey(a);
    const kb = getUrgencySortKey(b);
    if (ka !== kb) return ka - kb;
    return (a.id || "").localeCompare(b.id || "");
  });
}

/** Group sorted orders by priority tier for section headers. */
export function groupByPriority(orders: WorkOrder[]): { priority: string; label: string; color: string; bgColor: string; orders: WorkOrder[] }[] {
  const sorted = sortByUrgency(orders);
  const groups: Map<string, { label: string; color: string; bgColor: string; orders: WorkOrder[] }> = new Map();
  for (const wo of sorted) {
    const tier = getPriorityTier(wo.priority);
    const key = tier.label.split(" · ")[0] ?? "Other";
    if (!groups.has(key)) {
      groups.set(key, { label: tier.label, color: tier.color, bgColor: tier.bgColor, orders: [] });
    }
    groups.get(key)!.orders.push(wo);
  }
  const tierOrder = ["P5", "P6", "P8", "P9", "P10", "P14"];
  return Array.from(groups.entries())
    .map(([priority, g]) => ({ priority, ...g }))
    .sort((a, b) => {
      const ia = tierOrder.indexOf(a.priority);
      const ib = tierOrder.indexOf(b.priority);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.priority.localeCompare(b.priority);
    });
}

/** Distance placeholder when no coords (for future: use tech location vs WO address). */
export function getDistanceLabel(_wo: WorkOrder): string {
  return "— mi";
}
