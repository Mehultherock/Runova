import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { pendingSync, store } from "@/data/store";

export type SyncStatus = "synced" | "syncing" | "offline";

/**
 * Real sync state: a push is attempted on every reconnect and periodically while
 * online. Failed pushes keep the pending flag, so events are never lost — they
 * stay in localStorage and are retried when the network returns.
 */
export function useSyncStatus(): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>(() =>
    !navigator.onLine ? "offline" : pendingSync() ? "syncing" : "synced");

  const syncNow = useCallback(async () => {
    if (!navigator.onLine) { setStatus("offline"); return; }
    if (!api.token()) { setStatus(pendingSync() ? "offline" : "synced"); return; }
    setStatus("syncing");
    const ok = await store.pushNow();
    // Pull the server-merged dataset back so edits made on another device
    // appear here too. The local merge unions records and match events by id.
    if (ok) await store.pullNow();
    setStatus(ok ? "synced" : "offline");
  }, []);

  useEffect(() => {
    const onOnline = () => { void syncNow(); };
    const onOffline = () => setStatus("offline");
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    void syncNow();
    const timer = window.setInterval(() => { if (navigator.onLine && pendingSync()) void syncNow(); }, 30_000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.clearInterval(timer);
    };
  }, [syncNow]);

  return status;
}
