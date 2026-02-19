/**
 * Web storage using Dexie (IndexedDB). All data offline-first.
 * This file is only bundled for web (Metro resolves storage.web.ts).
 */
export { DEFAULT_SETTINGS, type AppSettings } from "./storage.types";
import { db } from "./db";
import type { WorkOrder } from "@/types/workOrder";
import type { Receipt } from "@/types/receipt";
import type { AppSettings } from "./storage.types";
import { DEFAULT_SETTINGS } from "./storage.types";

const SETTINGS_KEY = "app";
const WO_KEY_LEGACY = "@ante_work_orders";
const SETTINGS_KEY_LEGACY = "@ante_settings";
const RECEIPTS_KEY_LEGACY = "@ante_receipts";

let migrated = false;
async function migrateFromAsyncStorageIfNeeded(): Promise<void> {
  if (migrated) return;
  const count = await db.work_orders.count();
  if (count > 0) {
    migrated = true;
    return;
  }
  try {
    const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
    const woRaw = await AsyncStorage.getItem(WO_KEY_LEGACY);
    if (woRaw) {
      const parsed = JSON.parse(woRaw);
      const orders = Array.isArray(parsed) ? parsed : [];
      if (orders.length) await db.work_orders.bulkAdd(orders);
    }
    const setRaw = await AsyncStorage.getItem(SETTINGS_KEY_LEGACY);
    if (setRaw) await db.settings.put({ key: SETTINGS_KEY, value: setRaw });
    const recRaw = await AsyncStorage.getItem(RECEIPTS_KEY_LEGACY);
    if (recRaw) {
      const parsed = JSON.parse(recRaw);
      const receipts = Array.isArray(parsed) ? parsed : [];
      if (receipts.length) await db.receipts.bulkAdd(receipts);
    }
  } catch {
    // ignore
  }
  migrated = true;
}

// --- Work orders ---
export async function getWorkOrders(): Promise<WorkOrder[]> {
  await migrateFromAsyncStorageIfNeeded();
  return db.work_orders.toArray();
}

export async function saveWorkOrders(orders: WorkOrder[]): Promise<void> {
  await db.transaction("rw", db.work_orders, async () => {
    await db.work_orders.clear();
    if (orders.length) await db.work_orders.bulkAdd(orders);
  });
}

export async function getWorkOrder(id: string): Promise<WorkOrder | null> {
  return (await db.work_orders.get(id)) ?? null;
}

export async function upsertWorkOrder(order: WorkOrder): Promise<void> {
  await db.work_orders.put(order);
}

export async function approveWorkOrder(id: string): Promise<void> {
  const wo = await db.work_orders.get(id);
  if (wo) {
    wo.approvalStatus = "ready_for_customer";
    wo.rejectionNotes = undefined;
    await db.work_orders.put(wo);
  }
}

export async function rejectWorkOrder(id: string, notes: string): Promise<void> {
  const wo = await db.work_orders.get(id);
  if (wo) {
    wo.approvalStatus = "rejected";
    wo.rejectionNotes = notes;
    await db.work_orders.put(wo);
  }
}

// --- Settings ---
export async function getSettings(): Promise<AppSettings> {
  await migrateFromAsyncStorageIfNeeded();
  const row = await db.settings.get(SETTINGS_KEY);
  if (!row) return DEFAULT_SETTINGS;
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(row.value) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await db.settings.put({ key: SETTINGS_KEY, value: JSON.stringify(settings) });
}

// --- Receipts ---
export async function getReceipts(): Promise<Receipt[]> {
  await migrateFromAsyncStorageIfNeeded();
  return db.receipts.toArray();
}

export async function saveReceipts(receipts: Receipt[]): Promise<void> {
  await db.transaction("rw", db.receipts, async () => {
    await db.receipts.clear();
    if (receipts.length) await db.receipts.bulkAdd(receipts);
  });
}

export async function addReceipt(receipt: Omit<Receipt, "id" | "createdAt">): Promise<Receipt> {
  const newReceipt: Receipt = {
    ...receipt,
    id: `receipt-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    createdAt: new Date().toISOString(),
  };
  await db.receipts.add(newReceipt);
  return newReceipt;
}

export async function getReceiptsByWorkOrder(workOrderId: string): Promise<Receipt[]> {
  return db.receipts.where("workOrderId").equals(workOrderId).toArray();
}

export async function updateReceiptStatus(id: string, status: Receipt["status"]): Promise<void> {
  const r = await db.receipts.get(id);
  if (r) {
    r.status = status;
    await db.receipts.put(r);
  }
}

export async function updateReceipt(id: string, updates: Partial<Receipt>): Promise<void> {
  const r = await db.receipts.get(id);
  if (r) {
    const next = { ...r, ...updates };
    await db.receipts.put(next);
  }
}

export async function deleteReceipt(id: string): Promise<void> {
  await db.receipts.delete(id);
}

// --- Sync queue (offline-first) ---
export type SyncStatus = "idle" | "syncing" | "online" | "offline";

export async function getSyncQueueCount(): Promise<number> {
  return db.sync_queue.count();
}

export async function getSyncQueueItems(): Promise<{ id: string; type: string; createdAt: number }[]> {
  return db.sync_queue.orderBy("createdAt").toArray();
}

export async function addToSyncQueue(type: "work_order" | "receipt", payload: unknown): Promise<void> {
  await db.sync_queue.add({
    id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    type,
    payload: JSON.stringify(payload),
    createdAt: Date.now(),
    retries: 0,
  });
}

export async function removeSyncQueueItem(id: string): Promise<void> {
  await db.sync_queue.delete(id);
}

export async function incrementSyncRetry(id: string): Promise<void> {
  const item = await db.sync_queue.get(id);
  if (item) {
    item.retries += 1;
    await db.sync_queue.put(item);
  }
}

/** Mark work order as submitted locally and queue for sync */
export async function submitWorkOrderLocally(order: WorkOrder): Promise<void> {
  const settings = await getSettings();
  const withStatus: WorkOrder = {
    ...order,
    submitted: true,
    submittedAt: new Date().toISOString(),
    syncStatus: "pending",
    submittedBy: settings.technicianName || "Technician",
    approvalStatus: "pending",
  };
  await db.work_orders.put(withStatus);
  await addToSyncQueue("work_order", withStatus);
  requestBackgroundSync();
}

/** Ask the browser to run sync when back online (Background Sync API) */
function requestBackgroundSync(): void {
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator && "sync" in ServiceWorkerRegistration.prototype) {
    navigator.serviceWorker.ready.then((reg) => {
      (reg as ServiceWorkerRegistration & { sync: { register: (tag: string) => Promise<void> } }).sync?.register?.("ante-sync");
    }).catch(() => {});
  }
}

/** Process sync queue (call from SW or retry button). Returns number sent. */
export async function processSyncQueue(sendFn: (type: string, payload: unknown) => Promise<boolean>): Promise<number> {
  const items = await db.sync_queue.orderBy("createdAt").toArray();
  let sent = 0;
  for (const item of items) {
    try {
      const payload = JSON.parse(item.payload);
      const ok = await sendFn(item.type, payload);
      if (ok) {
        await db.sync_queue.delete(item.id);
        if (item.type === "work_order" && payload.id) {
          const wo = await db.work_orders.get(payload.id);
          if (wo) {
            wo.syncStatus = "synced";
            await db.work_orders.put(wo);
          }
        }
        sent++;
      }
    } catch {
      await incrementSyncRetry(item.id);
    }
  }
  return sent;
}
