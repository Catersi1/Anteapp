import type { WorkOrderChecklist } from "@/types/workOrder";

/** Submission allowed only when repair is complete (Yes) and all other requirements met */
export function isChecklistComplete(
  checklist: WorkOrderChecklist,
  involvesLighting: boolean
): boolean {
  if (checklist.repairComplete !== true) return false;
  const hasBeforePhotos = checklist.beforePhotos.length >= 1;
  const hasAfterPhotos = checklist.afterPhotos.length >= 1;
  const hasNotes = checklist.notes.trim().length > 0;
  const emsOk = !involvesLighting || checklist.emsConfirmed;
  return (
    checklist.clockedIn &&
    hasBeforePhotos &&
    hasNotes &&
    hasAfterPhotos &&
    checklist.clockedOut &&
    emsOk
  );
}

/** Returns human-readable errors blocking submission (empty when can submit) */
export function getChecklistSubmitErrors(
  checklist: WorkOrderChecklist,
  involvesLighting: boolean
): string[] {
  const errors: string[] = [];
  if (checklist.repairComplete === undefined) {
    errors.push("Answer whether the repair/maintenance is complete (Yes or No).");
    return errors;
  }
  if (checklist.repairComplete === false) {
    errors.push("Repair is not complete. Turn on \"Return Trip Needed\", add notes, and complete the job later. You can only submit when the repair is complete (Yes).");
    return errors;
  }
  if (!checklist.clockedIn) errors.push("Clock in first.");
  if (checklist.beforePhotos.length < 1) errors.push("Add at least one before photo.");
  if (checklist.notes.trim().length === 0) errors.push("Add work notes.");
  if (checklist.afterPhotos.length < 1) errors.push("Add at least one after photo (proof of job).");
  if (!checklist.clockedOut) errors.push("Clock out.");
  if (involvesLighting && !checklist.emsConfirmed) errors.push("Complete EMS confirmation (lighting).");
  return errors;
}

export function getChecklistProgress(
  checklist: WorkOrderChecklist,
  involvesLighting: boolean
): number {
  let total = involvesLighting ? 7 : 6;
  let done = 0;
  if (checklist.clockedIn) done++;
  if (checklist.beforePhotos.length >= 1) done++;
  if (checklist.notes.trim().length > 0) done++;
  if (checklist.afterPhotos.length >= 1) done++;
  if (checklist.clockedOut) done++;
  if (!involvesLighting || checklist.emsConfirmed) done++;
  return Math.round((done / total) * 100);
}

/** "Shine Score": % complete from photos + notes + clock (same as checklist progress, fun label) */
export function getShineScore(
  checklist: WorkOrderChecklist,
  involvesLighting: boolean
): number {
  return getChecklistProgress(checklist, involvesLighting);
}

export function getProgressSteps(
  checklist: WorkOrderChecklist,
  involvesLighting: boolean
): { label: string; done: boolean }[] {
  const steps = [
    { label: "Clocked In", done: checklist.clockedIn },
    { label: "Before Photos", done: checklist.beforePhotos.length >= 1 },
    { label: "Notes", done: checklist.notes.trim().length > 0 },
    { label: "After Photos", done: checklist.afterPhotos.length >= 1 },
    { label: "Clocked Out", done: checklist.clockedOut },
  ];
  if (involvesLighting) {
    steps.push({ label: "EMS Confirmed", done: checklist.emsConfirmed });
  }
  return steps;
}
