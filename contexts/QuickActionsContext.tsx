import React, { createContext, useContext, useState, useCallback } from "react";
import { QuickActionsSheet } from "@/components/QuickActionsSheet";

type QuickActionsContextValue = {
  openSheet: () => void;
  closeSheet: () => void;
};

const QuickActionsContext = createContext<QuickActionsContextValue | null>(null);

export function QuickActionsProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const openSheet = useCallback(() => setVisible(true), []);
  const closeSheet = useCallback(() => setVisible(false), []);

  return (
    <QuickActionsContext.Provider value={{ openSheet, closeSheet }}>
      {children}
      <QuickActionsSheet visible={visible} onClose={closeSheet} />
    </QuickActionsContext.Provider>
  );
}

export function useQuickActions() {
  const ctx = useContext(QuickActionsContext);
  if (!ctx) {
    return {
      openSheet: () => {},
      closeSheet: () => {},
    };
  }
  return ctx;
}
