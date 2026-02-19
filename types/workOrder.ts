/** Photo category tags for evidence and receipts */
export type PhotoCategory = "Damage" | "Repair In Progress" | "Completed" | "Receipt";

export interface ChecklistPhotoTag {
  uri: string;
  category: PhotoCategory;
  /** When category is Receipt, link to receipt id */
  receiptId?: string;
}

export interface WorkOrderChecklist {
  arrivedAt?: string;
  arrivedCoords?: { lat: number; lng: number };
  clockedIn: boolean;
  clockedInAt?: string;
  clockedInCoords?: { lat: number; lng: number };
  beforePhotos: string[];
  notes: string;
  afterPhotos: string[];
  /** Optional tags for any photo (before/after or extra). Receipt can link to receiptId */
  photoTags?: ChecklistPhotoTag[];
  clockedOut: boolean;
  clockedOutAt?: string;
  clockedOutCoords?: { lat: number; lng: number };
  emsConfirmed: boolean;
  emsConfirmedAt?: string;
  returnTripNeeded: boolean;
  bidRequired: boolean;
  /** true = Yes (complete), false = No (return trip), undefined = not answered */
  repairComplete?: boolean;
}

export const PHOTO_CATEGORIES: PhotoCategory[] = [
  "Damage",
  "Repair In Progress",
  "Completed",
  "Receipt",
];

/** Priority tier for queue: P5 = 48hrs, P8 = 10 days, etc. */
export type WorkOrderPriority = "P5" | "P8" | "P10" | "P14" | string;

export interface WorkOrder {
  id: string;
  title: string;
  location: string;
  address?: string;
  description: string;
  clientWoNumber: string;
  nte: string;
  due: string;
  dueDate?: string;
  /** Priority tier (e.g. P5 48hrs, P8 10 days). Used for queue grouping and urgency. */
  priority?: WorkOrderPriority;
  /** When assignment is used: technician id/name this WO is assigned to. Null/undefined = unassigned. */
  assignedToTechnicianId?: string | null;
  involvesLighting: boolean;
  checklist: WorkOrderChecklist;
  submitted: boolean;
  submittedAt?: string;
  /** Office instructions (admin-only edit); technician sees read-only */
  officeInstructions?: string;
  /** Offline-first sync state */
  syncStatus?: "local" | "pending" | "synced" | "failed";
  /** Who submitted (technician name); set at submit time */
  submittedBy?: string;
  /** Admin approval: pending → ready_for_customer or rejected */
  approvalStatus?: "pending" | "ready_for_customer" | "rejected";
  /** Set when office rejects; tech can resubmit after addressing */
  rejectionNotes?: string;
  /** Set when customer verification is signed → "Completed & Billed" */
  completionStatus?: "completed_billed";
  /** Filled when completionStatus is completed_billed */
  customerVerification?: CustomerVerification;
  /** Dimension measurements (camera + tap or manual + photo) */
  dimensionMeasurements?: DimensionMeasurement[];
}

export interface DimensionMeasurement {
  id: string;
  /** Web: data URL or base64; native: file URI */
  imageUri?: string;
  imageData?: string;
  note: string;
  /** Pixel distance between two taps (if from camera) */
  distancePx?: number;
  /** Converted values when scale is known (optional) */
  distanceInches?: number;
  distanceCm?: number;
  point1?: { x: number; y: number };
  point2?: { x: number; y: number };
  createdAt: string; // ISO
}

export interface CustomerVerificationLineItem {
  description: string;
  amount: string;
}

export interface CustomerVerification {
  lineItems: CustomerVerificationLineItem[];
  totalAmount: string;
  customerName: string;
  signatureDataUrl?: string;
  signedAt: string; // ISO
}

export const EMPTY_CHECKLIST: WorkOrderChecklist = {
  clockedIn: false,
  beforePhotos: [],
  notes: "",
  afterPhotos: [],
  clockedOut: false,
  emsConfirmed: false,
  returnTripNeeded: false,
  bidRequired: false,
};

export const HARDCODED_WORK_ORDER: WorkOrder = {
  id: "wo-379560",
  title: "Ante - CVS - 379560 - DUE 2/17",
  location: "CVS Store 379560",
  address: "123 Main St, City, ST 12345",
  description:
    "LIGHT FIXTURE-BUILDING/UNDERCANOPY/PERIMETER / DAMAGED/NOT LIT / Are all of the lights out?: Yes / Light in drive-thru needs replaced.",
  clientWoNumber: "341327683",
  nte: "$850.00",
  due: "February 17",
  dueDate: "2025-02-17",
  priority: "P5",
  involvesLighting: true,
  checklist: { ...EMPTY_CHECKLIST },
  submitted: false,
};
