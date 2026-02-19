export type UserRole = "technician" | "admin";

export interface AppSettings {
  technicianName: string;
  defaultStore: string;
  quickAddTemplate: string;
  isAdmin: boolean;
  role: UserRole;
}

export const DEFAULT_SETTINGS: AppSettings = {
  technicianName: "Ante",
  defaultStore: "",
  quickAddTemplate: "",
  isAdmin: false,
  role: "technician",
};
