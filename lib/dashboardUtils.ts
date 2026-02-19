import type { WorkOrder } from "@/types/workOrder";

/**
 * Get Monday 00:00:00 of the week containing `date`
 */
export function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const daysToMonday = (day + 6) % 7; // Mon=0, Tue=1, ..., Sun=6
  d.setDate(d.getDate() - daysToMonday);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Get Sunday 23:59:59 of the week containing `date`
 */
export function getWeekEnd(date: Date): Date {
  const start = getWeekStart(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return end;
}

/**
 * Work order activity date: submittedAt, or clockedInAt, or arrivedAt
 */
function getActivityDate(wo: WorkOrder): string | undefined {
  return (
    wo.submittedAt ??
    wo.checklist.clockedOutAt ??
    wo.checklist.clockedInAt ??
    wo.checklist.arrivedAt
  );
}

/**
 * Work orders with activity in the given week (Monday–Sunday)
 */
export function getWorkOrdersForWeek(
  orders: WorkOrder[],
  weekDate: Date
): WorkOrder[] {
  const start = getWeekStart(weekDate).getTime();
  const end = getWeekEnd(weekDate).getTime();

  return orders.filter((wo) => {
    const activityDate = getActivityDate(wo);
    if (!activityDate) return false;
    const ts = new Date(activityDate).getTime();
    return ts >= start && ts <= end;
  });
}

/**
 * Work orders with activity on the given day
 */
export function getWorkOrdersForDay(
  orders: WorkOrder[],
  dayDate: Date
): WorkOrder[] {
  const start = new Date(dayDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(dayDate);
  end.setHours(23, 59, 59, 999);

  return orders.filter((wo) => {
    const activityDate = getActivityDate(wo);
    if (!activityDate) return false;
    const ts = new Date(activityDate).getTime();
    return ts >= start.getTime() && ts <= end.getTime();
  });
}

/**
 * Get first available GPS coords for a work order
 */
export function getWorkOrderCoords(wo: WorkOrder): { lat: number; lng: number } | null {
  const c = wo.checklist;
  const coords = c.arrivedCoords ?? c.clockedInCoords ?? c.clockedOutCoords;
  return coords ?? null;
}

/**
 * Format week range for display: "Feb 17 – Feb 23, 2025"
 */
export function formatWeekRange(date: Date): string {
  const start = getWeekStart(date);
  const end = getWeekEnd(date);
  const opts: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    year: "numeric",
  };
  return `${start.toLocaleDateString("en-US", opts)} – ${end.toLocaleDateString("en-US", opts)}`;
}
