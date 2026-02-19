export type ReceiptStatus = "pending" | "submitted";

export type ReceiptCategory = "Parts" | "Materials" | "Travel";

export const RECEIPT_CATEGORIES: ReceiptCategory[] = ["Parts", "Materials", "Travel"];

export interface Receipt {
  id: string;
  workOrderId: string;
  clientWoNumber: string;
  date: string; // ISO date
  amount: string;
  /** Vendor / supplier name */
  vendorName?: string;
  /** Category for invoicing */
  category?: ReceiptCategory;
  /** Free-form notes (e.g. for office/mortgage servicer) */
  notes?: string;
  /** Native: file URI. Web: not set when using imageData */
  imageUri?: string;
  /** Web: base64 data URL or raw base64 for storage */
  imageData?: string;
  status: ReceiptStatus;
  technicianId: string;
  /** When amount > WO NTE: office can mark that NTE approval was requested/obtained */
  nteApprovalNeeded?: boolean;
  createdAt: string; // ISO
}
