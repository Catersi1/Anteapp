/**
 * Photo storage: on web uses Dexie (IndexedDB) + optional compression; on native uses file URIs.
 */
import { Platform } from "react-native";

const impl = Platform.OS === "web" ? require("./photoStorage.web") : require("./photoStorage.native");

export const isStoredPhotoUri = impl.isStoredPhotoUri as (uri: string) => boolean;
export const parseStoredPhotoUri = impl.parseStoredPhotoUri as (uri: string) => ReturnType<typeof impl.parseStoredPhotoUri>;
export const resolvePhotoUri = impl.resolvePhotoUri as (uri: string) => Promise<string>;
export const getStoredPhotoDataUrls = impl.getStoredPhotoDataUrls as (workOrderId: string) => Promise<{ kind: string; dataUrl: string; category?: string }[]>;
export const deleteStoredPhoto = impl.deleteStoredPhoto as (uri: string) => Promise<void>;

/** On web: store in Dexie and return ante:// URI. On native: return uri as-is. */
export async function storePhotoFromUri(
  workOrderId: string,
  kind: "before" | "after" | "tagged",
  index: number,
  uri: string,
  options?: { category?: string; receiptId?: string }
): Promise<string> {
  if (Platform.OS !== "web") return uri;
  const res = await fetch(uri);
  const blob = await res.blob();
  return impl.savePhotoForWorkOrder(workOrderId, kind, index, blob, options);
}
