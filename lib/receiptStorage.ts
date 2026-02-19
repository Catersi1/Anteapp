/**
 * Receipt storage – re-exports from main storage (Dexie on web, AsyncStorage on native).
 */
export {
  getReceipts,
  saveReceipts,
  addReceipt,
  getReceiptsByWorkOrder,
  updateReceiptStatus,
  updateReceipt,
  deleteReceipt,
} from "./storage";
