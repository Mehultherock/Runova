import { useEffect, useState } from "react";

export type SyncStatus = "synced" | "syncing" | "offline";

export function useSyncStatus(): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>(navigator.onLine ? "syncing" : "offline");

  useEffect(() => {
    let mounted = true;
    const update = () => {
      if (!mounted) return;
      if (!navigator.onLine) return setStatus("offline");
      setStatus("syncing");
      const worker = navigator.serviceWorker.controller;
      if (worker) {
        worker.postMessage({ type: "SYNC_STATUS" });
        const timer = window.setTimeout(() => { if (mounted && navigator.onLine) setStatus("synced"); }, 600);
        return () => window.clearTimeout(timer);
      }
      window.setTimeout(() => { if (mounted) setStatus("synced"); }, 600);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === "SYNC_STATUS_RESULT" && mounted) setStatus(navigator.onLine ? "synced" : "offline");
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    navigator.serviceWorker?.addEventListener("message", onMessage);
    update();
    return () => {
      mounted = false;
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, []);

  return status;
}
