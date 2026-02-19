/**
 * Storage facade: Dexie (IndexedDB) on web, AsyncStorage on native.
 * Re-exports types and platform-specific impl.
 */
import { Platform } from "react-native";
import type { WorkOrder } from "@/types/workOrder";
import type { Receipt } from "@/types/receipt";

export { DEFAULT_SETTINGS, type AppSettings } from "./storage.types";

const impl =
  Platform.OS === "web"
    ? require("./storage.web")
    : require("./storage.native");

export const getWorkOrders = impl.getWorkOrders as () => Promise<WorkOrder[]>;
export const saveWorkOrders = impl.saveWorkOrders as (orders: WorkOrder[]) => Promise<void>;
export const getWorkOrder = impl.getWorkOrder as (id: string) => Promise<WorkOrder | null>;
export const upsertWorkOrder = impl.upsertWorkOrder as (order: WorkOrder) => Promise<void>;
export const approveWorkOrder = impl.approveWorkOrder as (id: string) => Promise<void>;
export const rejectWorkOrder = impl.rejectWorkOrder as (id: string, notes: string) => Promise<void>;
export const getSettings = impl.getSettings;
export const saveSettings = impl.saveSettings;

// Receipts (same interface on both platforms)
export const getReceipts = impl.getReceipts as () => Promise<Receipt[]>;
export const saveReceipts = impl.saveReceipts as (receipts: Receipt[]) => Promise<void>;
export const addReceipt = impl.addReceipt as (
  receipt: Omit<Receipt, "id" | "createdAt">
) => Promise<Receipt>;
export const getReceiptsByWorkOrder = impl.getReceiptsByWorkOrder as (
  workOrderId: string
) => Promise<Receipt[]>;
export const updateReceiptStatus = impl.updateReceiptStatus as (
  id: string,
  status: Receipt["status"]
) => Promise<void>;
export const updateReceipt = impl.updateReceipt as (
  id: string,
  updates: Partial<Receipt>
) => Promise<void>;
export const deleteReceipt = impl.deleteReceipt as (id: string) => Promise<void>;

// Sync queue (offline-first)
export const getSyncQueueCount = impl.getSyncQueueCount as () => Promise<number>;
export const getSyncQueueItems = impl.getSyncQueueItems;
export const addToSyncQueue = impl.addToSyncQueue;
export const removeSyncQueueItem = impl.removeSyncQueueItem;
export const incrementSyncRetry = impl.incrementSyncRetry;
export const submitWorkOrderLocally = impl.submitWorkOrderLocally as (
  order: WorkOrder
) => Promise<void>;
export const processSyncQueue = impl.processSyncQueue as (
  sendFn: (type: string, payload: unknown) => Promise<boolean>
) => Promise<number>;
export type SyncStatus = impl.SyncStatus;
