/**
 * Dexie IndexedDB schema (web only). Do not import on native.
 */
import Dexie, { type Table } from "dexie";
import type { WorkOrder } from "@/types/workOrder";
import type { Receipt } from "@/types/receipt";
import type { AppSettings } from "./storage.types";

export interface SyncQueueItem {
  id: string;
  type: "work_order" | "receipt";
  payload: string; // JSON
  createdAt: number;
  retries: number;
}

/** Stored photo blob for offline (web). Key: workOrderId_kind_index */
export interface StoredPhoto {
  id: string;
  workOrderId: string;
  kind: "before" | "after" | "tagged";
  index: number;
  /** Base64 data URL or raw base64 */
  dataUrl: string;
  category?: string;
  receiptId?: string;
  createdAt: number;
}

/** Generated PDF summary for a submitted work order (queued for office) */
export interface WorkOrderSummaryPdfRecord {
  workOrderId: string;
  pdfBase64: string;
  createdAt: string;
}

export class AnteDexieDB extends Dexie {
  work_orders!: Table<WorkOrder, string>;
  receipts!: Table<Receipt, string>;
  settings!: Table<{ key: string; value: string }, string>;
  sync_queue!: Table<SyncQueueItem, string>;
  photos!: Table<StoredPhoto, string>;
  summary_pdfs!: Table<WorkOrderSummaryPdfRecord, string>;

  constructor() {
    super("AnteServiceProDB");
    this.version(1).stores({
      work_orders: "id",
      receipts: "id, workOrderId, createdAt",
      settings: "key",
      sync_queue: "id, type, createdAt",
    });
    this.version(2).stores({
      work_orders: "id",
      receipts: "id, workOrderId, createdAt",
      settings: "key",
      sync_queue: "id, type, createdAt",
      photos: "id, workOrderId",
      summary_pdfs: "workOrderId",
    });
  }
}

export const db = new AnteDexieDB();
