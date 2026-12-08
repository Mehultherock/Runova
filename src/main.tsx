import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { api } from "./lib/api";
import { store } from "./data/store";
import type { RunovaData } from "./types";
import "./index.css";

const Intro3D = lazy(() => import("./components/Intro3D"));

function introCapable(): boolean {
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
    if (localStorage.getItem("runova.lowdata.v1") === "on") return false;
    const nav = navigator as Navigator & { deviceMemory?: number };
    if ((nav.deviceMemory ?? 8) <= 2 || (nav.hardwareConcurrency ?? 8) <= 2) return false;
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch { return false; }
}

function LogoFade({ onDone }: { onDone: () => void }) {
  React.useEffect(() => {
    const timer = window.setTimeout(onDone, 600);
    return () => window.clearTimeout(timer);
  }, [onDone]);
  return <div className="intro-fade"><div className="intro-wordmark italic">RUNOVA</div></div>;
}

function Root() {
  const [intro, setIntro] = useState(true);
  const [full3d] = useState(introCapable);

  useEffect(() => {
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    if (api.token() && navigator.onLine) void api.pullData<RunovaData>().then((remote) => { if (remote) store.hydrate(remote); });
    const flush = () => { if (api.token() && navigator.onLine) void store.pushNow(); };
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
    return () => { window.removeEventListener("beforeunload", flush); };
  }, []);

  const finish = useCallback(() => {
    setIntro(false);
    window.setTimeout(() => {
      const main = document.querySelector("main");
      if (main) {
        (main as HTMLElement).setAttribute("tabindex", "-1");
        (main as HTMLElement).focus({ preventScroll: true });
      }
    }, 60);
  }, []);
  return (
    <React.StrictMode>
      {intro && (full3d ? (
        <Suspense fallback={<div className="intro-fade"><div className="intro-wordmark italic">RUNOVA</div></div>}>
          <Intro3D onDone={finish} />
        </Suspense>
      ) : <LogoFade onDone={finish} />)}
      <App />
    </React.StrictMode>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(<Root />);
