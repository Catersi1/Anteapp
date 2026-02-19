/**
 * Native: no IndexedDB; use file URIs as-is. Resolve is a no-op.
 */
export function isStoredPhotoUri(_uri: string): boolean {
  return false;
}

export function parseStoredPhotoUri(_uri: string): null {
  return null;
}

export async function savePhotoForWorkOrder(
  _workOrderId: string,
  _kind: "before" | "after" | "tagged",
  _index: number,
  _dataUrlOrBlob: string | Blob,
  _options?: { category?: string; receiptId?: string }
): Promise<string> {
  throw new Error("savePhotoForWorkOrder is web-only; on native use file URI directly");
}

export async function resolvePhotoUri(uri: string): Promise<string> {
  return uri;
}

export async function getStoredPhotoDataUrls(_workOrderId: string): Promise<{ kind: string; dataUrl: string; category?: string }[]> {
  return [];
}

export async function deleteStoredPhoto(_uri: string): Promise<void> {
  // no-op on native
}
