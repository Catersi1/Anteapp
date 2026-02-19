import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { Platform } from "react-native";
import {
  getSyncQueueCount,
  processSyncQueue,
  type SyncStatus,
} from "@/lib/storage";

type SyncContextValue = {
  queueCount: number;
  status: SyncStatus;
  isOnline: boolean;
  retrySync: () => Promise<void>;
  refresh: () => Promise<void>;
};

const SyncContext = createContext<SyncContextValue | null>(null);

/** Default send: no backend yet; mark as synced so queue drains. Replace with real API. */
async function defaultSendFn(_type: string, _payload: unknown): Promise<boolean> {
  await new Promise((r) => setTimeout(r, 300));
  return true;
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const [queueCount, setQueueCount] = useState(0);
  const [status, setStatus] = useState<SyncStatus>("idle");
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const refresh = useCallback(async () => {
    const count = await getSyncQueueCount();
    setQueueCount(count);
  }, []);

  const retrySync = useCallback(async () => {
    setStatus("syncing");
    try {
      const sendFn = typeof (globalThis as unknown as { __ante_sync_send?: typeof defaultSendFn }).__ante_sync_send === "function"
        ? (globalThis as unknown as { __ante_sync_send: typeof defaultSendFn }).__ante_sync_send
        : defaultSendFn;
      const sent = await processSyncQueue(sendFn);
      if (sent > 0) await refresh();
    } finally {
      setStatus("idle");
    }
  }, [refresh]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const onOnline = () => {
      setIsOnline(true);
      retrySync();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [retrySync]);

  // Service Worker: register sync-sw and listen for Background Sync event
  const retryRef = useRef(retrySync);
  retryRef.current = retrySync;
  useEffect(() => {
    if (Platform.OS !== "web" || typeof navigator === "undefined" || !navigator.serviceWorker) return;
    navigator.serviceWorker.register("/sync-sw.js", { scope: "/" }).catch(() => {});
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "ANTE_SYNC") retryRef.current();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener?.("message", onMessage);
  }, []);

  return (
    <SyncContext.Provider
      value={{
        queueCount,
        status,
        isOnline,
        retrySync,
        refresh,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    return {
      queueCount: 0,
      status: "idle" as SyncStatus,
      isOnline: true,
      retrySync: async () => {},
      refresh: async () => {},
    };
  }
  return ctx;
}
