/**
 * Arrive By / Resolve By countdown using date-fns. Live-updating strings and urgency.
 */
import {
  format,
  differenceInMinutes,
  differenceInHours,
  isPast,
  parseISO,
} from "date-fns";
const URGENT_HOURS = 4;

/** Resolve By = dueDate. Arrive By = same deadline (or could be derived as dueDate - buffer). */
export function getResolveByDate(dueDate?: string | null): Date | null {
  if (!dueDate) return null;
  try {
    const d = typeof dueDate === "string" ? parseISO(dueDate) : new Date(dueDate);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

/** Arrive By: default to same as resolve by (end of due date). */
export function getArriveByDate(dueDate?: string | null): Date | null {
  return getResolveByDate(dueDate);
}

/** Minutes left until date (negative if past). */
export function getMinutesLeft(date: Date | null): number {
  if (!date) return Infinity;
  return differenceInMinutes(date, new Date());
}

export function getHoursLeft(date: Date | null): number {
  if (!date) return Infinity;
  return differenceInHours(date, new Date());
}

/** Human-readable countdown: "22h 15m left" or "Overdue" or "—". */
export function formatCountdown(date: Date | null): string {
  if (!date) return "—";
  const now = new Date();
  if (isPast(date)) return "Overdue";
  const mins = differenceInMinutes(date, now);
  const hours = Math.floor(mins / 60);
  const m = mins % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const h = hours % 24;
    if (h === 0) return `${days}d left`;
    return `${days}d ${h}h left`;
  }
  if (hours > 0) return `${hours}h ${m}m left`;
  return `${m}m left`;
}

/** Short label for list: "22h 15m left" with urgency. */
export function getCountdownState(dueDate?: string | null): {
  text: string;
  urgent: boolean;
  hoursLeft: number;
  isOverdue: boolean;
} {
  const date = getResolveByDate(dueDate);
  const hoursLeft = date ? differenceInHours(date, new Date()) : Infinity;
  const minsLeft = date ? differenceInMinutes(date, new Date()) : Infinity;
  const isOverdue = date ? isPast(date) : false;
  const urgent = !isOverdue && minsLeft < URGENT_HOURS * 60 && minsLeft > 0;
  return {
    text: formatCountdown(date),
    urgent,
    hoursLeft: Math.max(0, hoursLeft),
    isOverdue,
  };
}

/** Format deadline for display (e.g. "Feb 17, 2025 5:00 PM"). */
export function formatDeadline(dueDate?: string | null): string {
  const date = getResolveByDate(dueDate);
  if (!date) return "—";
  return format(date, "MMM d, yyyy h:mm a");
}

/** Format date only (e.g. "Feb 17, 2025"). */
export function formatDueDate(dueDate?: string | null): string {
  const date = getResolveByDate(dueDate);
  if (!date) return "—";
  return format(date, "MMM d, yyyy");
}

export const URGENT_BANNER_MESSAGE = "Urgent — Arrive soon to meet SLA";
