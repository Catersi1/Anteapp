/**
 * Native (iOS/Android) storage using AsyncStorage. Sync queue stored locally.
 * This file is only bundled for native (Metro resolves storage.native.ts).
 */
export { DEFAULT_SETTINGS, type AppSettings } from "./storage.types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { WorkOrder } from "@/types/workOrder";
import type { Receipt } from "@/types/receipt";
import type { AppSettings } from "./storage.types";
import { DEFAULT_SETTINGS } from "./storage.types";

const WO_KEY = "@ante_work_orders";
const SETTINGS_KEY = "@ante_settings";
const RECEIPTS_KEY = "@ante_receipts";
const SYNC_QUEUE_KEY = "@ante_sync_queue";

interface SyncQueueItem {
  id: string;
  type: "work_order" | "receipt";
  payload: string;
  createdAt: number;
  retries: number;
}

// --- Work orders ---
export async function getWorkOrders(): Promise<WorkOrder[]> {
  try {
    const raw = await AsyncStorage.getItem(WO_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveWorkOrders(orders: WorkOrder[]): Promise<void> {
  await AsyncStorage.setItem(WO_KEY, JSON.stringify(orders));
}

export async function getWorkOrder(id: string): Promise<WorkOrder | null> {
  const orders = await getWorkOrders();
  return orders.find((o) => o.id === id) ?? null;
}

export async function upsertWorkOrder(order: WorkOrder): Promise<void> {
  const orders = await getWorkOrders();
  const idx = orders.findIndex((o) => o.id === order.id);
  if (idx >= 0) orders[idx] = order;
  else orders.push(order);
  await saveWorkOrders(orders);
}

export async function approveWorkOrder(id: string): Promise<void> {
  const orders = await getWorkOrders();
  const wo = orders.find((o) => o.id === id);
  if (wo) {
    wo.approvalStatus = "ready_for_customer";
    wo.rejectionNotes = undefined;
    await upsertWorkOrder(wo);
  }
}

export async function rejectWorkOrder(id: string, notes: string): Promise<void> {
  const orders = await getWorkOrders();
  const wo = orders.find((o) => o.id === id);
  if (wo) {
    wo.approvalStatus = "rejected";
    wo.rejectionNotes = notes;
    await upsertWorkOrder(wo);
  }
}

// --- Settings ---
export async function getSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

// --- Receipts ---
export async function getReceipts(): Promise<Receipt[]> {
  try {
    const raw = await AsyncStorage.getItem(RECEIPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveReceipts(receipts: Receipt[]): Promise<void> {
  await AsyncStorage.setItem(RECEIPTS_KEY, JSON.stringify(receipts));
}

export async function addReceipt(receipt: Omit<Receipt, "id" | "createdAt">): Promise<Receipt> {
  const list = await getReceipts();
  const newReceipt: Receipt = {
    ...receipt,
    id: `receipt-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    createdAt: new Date().toISOString(),
  };
  list.push(newReceipt);
  await saveReceipts(list);
  return newReceipt;
}

export async function getReceiptsByWorkOrder(workOrderId: string): Promise<Receipt[]> {
  const list = await getReceipts();
  return list.filter((r) => r.workOrderId === workOrderId);
}

export async function updateReceiptStatus(id: string, status: Receipt["status"]): Promise<void> {
  const list = await getReceipts();
  const idx = list.findIndex((r) => r.id === id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], status };
    await saveReceipts(list);
  }
}

export async function updateReceipt(id: string, updates: Partial<Receipt>): Promise<void> {
  const list = await getReceipts();
  const idx = list.findIndex((r) => r.id === id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...updates };
    await saveReceipts(list);
  }
}

export async function deleteReceipt(id: string): Promise<void> {
  const list = (await getReceipts()).filter((x) => x.id !== id);
  await saveReceipts(list);
}

// --- Sync queue ---
export type SyncStatus = "idle" | "syncing" | "online" | "offline";

async function getSyncQueue(): Promise<SyncQueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveSyncQueue(items: SyncQueueItem[]): Promise<void> {
  await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(items));
}

export async function getSyncQueueCount(): Promise<number> {
  return (await getSyncQueue()).length;
}

export async function getSyncQueueItems(): Promise<{ id: string; type: string; createdAt: number }[]> {
  return getSyncQueue();
}

export async function addToSyncQueue(type: "work_order" | "receipt", payload: unknown): Promise<void> {
  const queue = await getSyncQueue();
  queue.push({
    id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    type,
    payload: JSON.stringify(payload),
    createdAt: Date.now(),
    retries: 0,
  });
  await saveSyncQueue(queue);
}

export async function removeSyncQueueItem(id: string): Promise<void> {
  const queue = (await getSyncQueue()).filter((i) => i.id !== id);
  await saveSyncQueue(queue);
}

export async function incrementSyncRetry(id: string): Promise<void> {
  const queue = await getSyncQueue();
  const item = queue.find((i) => i.id === id);
  if (item) {
    item.retries += 1;
    await saveSyncQueue(queue);
  }
}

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
  await upsertWorkOrder(withStatus);
  await addToSyncQueue("work_order", withStatus);
}

export async function processSyncQueue(
  sendFn: (type: string, payload: unknown) => Promise<boolean>
): Promise<number> {
  const queue = await getSyncQueue();
  const sorted = [...queue].sort((a, b) => a.createdAt - b.createdAt);
  let sent = 0;
  for (const item of sorted) {
    try {
      const payload = JSON.parse(item.payload);
      const ok = await sendFn(item.type, payload);
      if (ok) {
        await removeSyncQueueItem(item.id);
        if (item.type === "work_order" && payload.id) {
          const orders = await getWorkOrders();
          const wo = orders.find((o) => o.id === payload.id);
          if (wo) {
            wo.syncStatus = "synced";
            await upsertWorkOrder(wo);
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
