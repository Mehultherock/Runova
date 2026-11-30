import { useEffect, useState } from "react";
import { Check, Download, Sparkles, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { store, useRunovaData, userStore } from "@/data/store";

const STYLES = ["Cartoon Hero", "Comic Book", "3D Pixar-like", "Flat Vector", "Pixel Art", "Anime-inspired", "Sketch/Doodle", "Neon Stadium", "Trading-Card Portrait"];
const POSES = ["batting stance", "bowling action", "six celebration", "wicketkeeper dive", "trophy lift", "helmet-off salute"];
const BACKGROUNDS = ["stadium floodlights", "pitch", "solid team color", "gradient"];

interface Avatar { id: string; imageUrl: string; style: string; aiGenerated: boolean }

export default function AIAvatarStudio({ onClose }: { onClose: () => void }) {
  const { players } = useRunovaData();
  const [style, setStyle] = useState(STYLES[0]);
  const [pose, setPose] = useState(POSES[0]);
  const [background, setBackground] = useState(BACKGROUNDS[0]);
  const [expression, setExpression] = useState("focused");
  const [teamColor, setTeamColor] = useState("#C6FF3D");
  const [results, setResults] = useState<Avatar[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [saved, setSaved] = useState<Avatar[]>([]);

  const refresh = () => {
    void api.request<{ avatar: { used: number; limit: number } }>("/ai/usage").then((r) => setUsage(r.avatar)).catch(() => undefined);
    void api.request<{ avatars: Avatar[] }>("/ai/avatars").then((r) => setSaved(r.avatars)).catch(() => undefined);
  };
  useEffect(refresh, []);

  const generate = async () => {
    setLoading(true); setMessage(""); setResults([]);
    try {
      const r = await api.request<{ avatars: Avatar[]; fallback?: boolean }>("/ai/avatar/generate", {
        method: "POST",
        body: { mode: "describe", style, options: { pose, background, expression, kit: teamColor, description: "" } },
      });
      setResults(r.avatars);
      setMessage(r.fallback ? "AI quota is unavailable — showing built-in initials avatars. Nothing was charged." : "");
      refresh();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Generation failed."); }
    setLoading(false);
  };

  const createCharacter = () => {
    const me = players.find((p) => p.signUpNo === userStore.get()?.signUpNo) ?? players[0];
    const initials = (me?.name ?? "R").trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();
    const safe = (s: string) => s.replace(/[<>&]/g, "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256"><rect width="256" height="256" rx="48" fill="#121B2E"/><circle cx="128" cy="95" r="44" fill="#E7B58C"/><rect x="86" y="139" width="84" height="78" rx="18" fill="${safe(teamColor)}"/><text x="128" y="192" font-family="Arial" font-size="34" font-weight="800" text-anchor="middle" fill="#0B1220">${safe(initials)}</text><rect x="178" y="70" width="10" height="120" rx="5" fill="#D9A45B" transform="rotate(18 183 130)"/><text x="128" y="238" font-family="Arial" font-size="14" font-weight="700" text-anchor="middle" fill="${safe(teamColor)}">${safe(style)}</text></svg>`;
    const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    if (me) store.updatePlayer(me.id, { photoDataUrl: dataUrl });
    setResults([{ id: "builtin", imageUrl: dataUrl, style, aiGenerated: false }]);
    setMessage("Built-in character created from your player details. No AI quota used.");
  };

  const activate = async (avatar: Avatar) => {
    try {
      await api.request(`/ai/avatars/${avatar.id}/activate`, { method: "POST" });
      setMessage("Set as your profile picture."); refresh();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not activate."); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel studio" onClick={(e) => e.stopPropagation()}>
        <div className="card-head"><h3 className="card-title"><Sparkles size={15} /> AI Avatar Studio</h3><button className="btn btn-ghost btn-sm" onClick={onClose}><X size={14} /></button></div>
        {usage && <p className="hint">{usage.limit - usage.used} of {usage.limit} left today</p>}
        <div className="field"><label>Style</label><div className="chip-row">{STYLES.map((s) => <button key={s} className={`chip ${style === s ? "active" : ""}`} onClick={() => setStyle(s)}>{s}</button>)}</div></div>
        <div className="field"><label>Pose</label><select className="select" value={pose} onChange={(e) => setPose(e.target.value)}>{POSES.map((p) => <option key={p}>{p}</option>)}</select></div>
        <div className="field"><label>Background</label><select className="select" value={background} onChange={(e) => setBackground(e.target.value)}>{BACKGROUNDS.map((b) => <option key={b}>{b}</option>)}</select></div>
        <div className="field"><label>Expression</label><input className="input" value={expression} onChange={(e) => setExpression(e.target.value)} /></div>
        <div className="field"><label>Kit colour</label><input type="color" value={teamColor} onChange={(e) => setTeamColor(e.target.value)} /></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-primary" onClick={() => void generate()} disabled={loading}>{loading ? "Warming up in the nets…" : "Generate 4 avatars"}</button>
          <button className="btn btn-ghost" onClick={createCharacter}>Create character</button>
        </div>
        {message && <p className="hint" style={{ marginTop: 8 }}>{message}</p>}
        {results.length > 0 && <div className="avatar-grid">{results.map((a) => <div key={a.id} className="avatar-result"><img src={a.imageUrl} alt="AI avatar" /><span className="badge badge-lime">{a.aiGenerated ? "AI-generated" : "Built-in"}</span><div style={{ display: "flex", gap: 6, marginTop: 6 }}><button className="btn btn-primary btn-sm" onClick={() => void activate(a)}><Check size={12} /> Use</button><a className="btn btn-ghost btn-sm" href={a.imageUrl} download="runova-avatar.png"><Download size={12} /></a></div></div>)}</div>}
        {saved.length > 0 && <div style={{ marginTop: 14 }}><div className="card-title">My avatars</div><div className="avatar-grid">{saved.map((a) => <div key={a.id} className="avatar-result"><img src={a.imageUrl} alt="Saved avatar" /><button className="btn btn-ghost btn-sm" onClick={() => { void api.request(`/ai/avatars/${a.id}`, { method: "DELETE" }).then(refresh); }}><Trash2 size={12} /></button></div>)}</div></div>}
        <p className="hint" style={{ marginTop: 10 }}>{players.length ? "Generated from recorded player details only. No source photo is stored." : "Add a player to your profile before generating."}</p>
      </div>
    </div>
  );
}
