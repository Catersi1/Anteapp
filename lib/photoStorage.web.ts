/**
 * Web: store photos in IndexedDB (Dexie), compress if large. Resolve ante:// URIs for display.
 */
import { db } from "./db";

const ANTE_PREFIX = "ante://wo/";

function photoId(workOrderId: string, kind: "before" | "after" | "tagged", index: number): string {
  return `${workOrderId}_${kind}_${index}`;
}

export function isStoredPhotoUri(uri: string): boolean {
  return uri.startsWith(ANTE_PREFIX);
}

/** Parse ante://wo/{workOrderId}/{kind}/{index} */
export function parseStoredPhotoUri(uri: string): { workOrderId: string; kind: "before" | "after" | "tagged"; index: number } | null {
  if (!uri.startsWith(ANTE_PREFIX)) return null;
  const rest = uri.slice(ANTE_PREFIX.length);
  const parts = rest.split("/");
  if (parts.length < 3) return null;
  const [workOrderId, kind, indexStr] = parts;
  const index = parseInt(indexStr ?? "0", 10);
  if (kind !== "before" && kind !== "after" && kind !== "tagged" || isNaN(index)) return null;
  return { workOrderId: workOrderId ?? "", kind, index };
}

/** Compress image if library available (optional dependency). */
async function compressImageIfNeeded(dataUrl: string, maxSizeMB = 1.5): Promise<string> {
  try {
    const mod = await import("browser-image-compression");
    const compression = mod.default;
    const blob = await fetch(dataUrl).then((r) => r.blob());
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    if (blob.size <= maxSizeBytes) return dataUrl;
    const file = blob instanceof File ? blob : new File([blob], "photo.jpg", { type: blob.type || "image/jpeg" });
    const opt = { maxSizeMB, useWebWorker: false };
    const compressed = await compression(file, opt);
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(compressed);
    });
  } catch {
    return dataUrl;
  }
}

/** Save photo blob for a work order. Returns URI to store in checklist (ante://...). */
export async function savePhotoForWorkOrder(
  workOrderId: string,
  kind: "before" | "after" | "tagged",
  index: number,
  dataUrlOrBlob: string | Blob,
  options?: { category?: string; receiptId?: string }
): Promise<string> {
  let dataUrl: string;
  if (typeof dataUrlOrBlob === "string") {
    dataUrl = dataUrlOrBlob;
  } else {
    dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onloadend = () => resolve(r.result as string);
      r.onerror = reject;
      r.readAsDataURL(dataUrlOrBlob);
    });
  }
  dataUrl = await compressImageIfNeeded(dataUrl);
  const id = photoId(workOrderId, kind, index);
  await db.photos.put({
    id,
    workOrderId,
    kind,
    index,
    dataUrl,
    category: options?.category,
    receiptId: options?.receiptId,
    createdAt: Date.now(),
  });
  return `${ANTE_PREFIX}${workOrderId}/${kind}/${index}`;
}

/** Resolve display URL: ante:// -> dataUrl from Dexie; otherwise return as-is */
export async function resolvePhotoUri(uri: string): Promise<string> {
  const parsed = parseStoredPhotoUri(uri);
  if (!parsed) return uri;
  const rec = await db.photos.get(photoId(parsed.workOrderId, parsed.kind, parsed.index));
  return rec?.dataUrl ?? uri;
}

/** Load all stored photo URIs for a work order (for PDF/export) */
export async function getStoredPhotoDataUrls(workOrderId: string): Promise<{ kind: string; dataUrl: string; category?: string }[]> {
  const rows = await db.photos.where("workOrderId").equals(workOrderId).sortBy("kind");
  return rows.map((r) => ({ kind: r.kind, dataUrl: r.dataUrl, category: r.category }));
}

/** Delete stored photo by URI */
export async function deleteStoredPhoto(uri: string): Promise<void> {
  const parsed = parseStoredPhotoUri(uri);
  if (!parsed) return;
  const id = photoId(parsed.workOrderId, parsed.kind, parsed.index);
  await db.photos.delete(id);
}
