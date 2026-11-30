import { useState } from "react";
import { CloudDownload, CloudUpload, Download, Sparkles } from "lucide-react";
import { signInWithGoogle, syncFromCloud, syncToCloud } from "@/lib/firebase";
import { api } from "@/lib/api";
import { firebaseConfigured } from "@/lib/firebaseConfig";
import { accountStore, store } from "@/data/store";
import { useEffect } from "react";

export function SettingsPage() {
  const [aiReady, setAiReady] = useState(false);
  const [message, setMessage] = useState("");
  const [sound, setSound] = useState(() => localStorage.getItem("runova.sound.v1") === "on");
  const [autoPosts, setAutoPosts] = useState(() => localStorage.getItem("runova.autoposts.v1") !== "off");
  const [quietHours, setQuietHours] = useState(() => localStorage.getItem("runova.quiet.v1") ?? "");
  useEffect(() => { document.documentElement.dataset.theme = "dark"; }, []);
  useEffect(() => {
    void api.request<{ ai?: boolean }>("/health").then((j) => setAiReady(!!j.ai)).catch(() => setAiReady(false));
  }, []);
  return (
    <div style={{ maxWidth: 720, margin: "0 auto" }} className="stack">
      <div className="card card-pad">
        <div className="card-head"><h3 className="card-title">Google account</h3><span className={`badge ${firebaseConfigured ? "badge-lime" : ""}`}>{firebaseConfigured ? "Configured" : "Not configured"}</span></div>
        <p className="hint">Google Sign-In is handled by Firebase on the server boundary. Add your Firebase web config to <code>.env.local</code> to enable it. Password and OTP accounts continue to work without it.</p>
        <button className="btn btn-ghost btn-sm" disabled={!firebaseConfigured} onClick={() => { void signInWithGoogle().then((u) => { void accountStore.loginGoogle(u.name, u.email ?? `${u.signUpNo}@runova.local`); setMessage("Google account linked."); }).catch((e) => setMessage(e instanceof Error ? e.message : "Could not link Google.")); }}>Link Google account</button>
      </div>
      <div className="card card-pad">
        <div className="card-head"><h3 className="card-title"><Sparkles size={15} style={{ verticalAlign: -3 }} /> RUNOVA Intelligence</h3><span className={`badge ${aiReady ? "badge-lime" : ""}`}>{aiReady ? "Gemini active" : "Grounded mode"}</span></div>
        <p className="hint">AI runs through the server with the key stored in its environment. Nothing to enter here — match reports and the cricket chat use it automatically. If it is unavailable, RUNOVA falls back to reports computed from your recorded events.</p>
      </div>
      <div className="card card-pad">
        <div className="card-head"><h3 className="card-title">Match feel & data</h3><span className="badge badge-lime">Sporty dark only</span></div>
        <p className="hint">The broadcast-dark design is fixed for everyone. Haptics, boundary banners and button feedback are always on (except reduced-motion users).</p>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 10 }}><input type="checkbox" checked={sound} onChange={(e) => { setSound(e.target.checked); localStorage.setItem("runova.sound.v1", e.target.checked ? "on" : "off"); }} /> Sound effects (off by default)</label>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 10 }}><input type="checkbox" checked={autoPosts} onChange={(e) => { setAutoPosts(e.target.checked); localStorage.setItem("runova.autoposts.v1", e.target.checked ? "on" : "off"); }} /> Auto-generate match & milestone posts</label>
        <div className="field"><label>Notification quiet hours</label><input className="input" value={quietHours} onChange={(e) => { setQuietHours(e.target.value); localStorage.setItem("runova.quiet.v1", e.target.value); }} placeholder="e.g. 22:00-07:00" /></div>
        <button className="btn btn-ghost" onClick={() => {
          const url = URL.createObjectURL(new Blob([store.exportData()], { type: "application/json" }));
          const a = document.createElement("a"); a.href = url; a.download = "runova-data.json"; a.click(); URL.revokeObjectURL(url);
        }}><Download size={14} /> Export all data (JSON)</button>
      </div>
      <div className="card card-pad">
        <div className="card-head"><h3 className="card-title">Firebase cloud sync</h3><span className="badge">{firebaseConfigured ? "Configured" : "Not configured"}</span></div>
        <p className="hint">Sign in with Google on the Account page, then push or restore a snapshot of your local RUNOVA data to Firestore at users/&lt;uid&gt;/runova/snapshot.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-ghost btn-sm" disabled={!firebaseConfigured} onClick={() => { void syncToCloud().then((r) => setMessage(r.message)); }}><CloudUpload size={14} /> Push to Firestore</button>
          <button className="btn btn-ghost btn-sm" disabled={!firebaseConfigured} onClick={() => { void syncFromCloud().then((r) => setMessage(r.message)); }}><CloudDownload size={14} /> Restore from Firestore</button>
        </div>
        {message && <p className="hint" style={{ marginTop: 8 }}>{message}</p>}
      </div>
      <div className="card card-pad">
        <div className="card-head"><h3 className="card-title">Integrations not connected in this build</h3></div>
        <p className="hint">Cloud SQL / PostgreSQL, WhatsApp Business API, UPI/Razorpay payments, real SMS OTP, and photo OCR/vision import require external accounts and credentials. Nothing here is simulated as working.</p>
      </div>
    </div>
  );
}
