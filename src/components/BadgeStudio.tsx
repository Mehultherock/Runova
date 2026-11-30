import { useState } from "react";
import { Save, Sparkles } from "lucide-react";
import { store } from "@/data/store";
import type { Team } from "@/types";

interface Props { team: Team }

function badgeSvg(team: Team, style: string): string {
  const text = (team.shortName || team.name.slice(0, 3)).toUpperCase().slice(0, 4);
  const primary = team.jerseyPrimary ?? "#0B1220";
  const accent = team.jerseySecondary ?? "#C7F000";
  const city = (team.city || "CRICKET").toUpperCase().slice(0, 12);
  const safe = (s: string) => s.replace(/[<>&"']/g, "");
  const frames: Record<string, string> = {
    Shield: `<path d="M64 8 L116 28 V72 Q116 108 64 122 Q12 108 12 72 V28 Z" fill="${safe(primary)}" stroke="${safe(accent)}" stroke-width="4"/>`,
    Circle: `<circle cx="64" cy="64" r="56" fill="${safe(primary)}" stroke="${safe(accent)}" stroke-width="4"/>`,
    Crest: `<rect x="12" y="12" width="104" height="104" rx="22" fill="${safe(primary)}" stroke="${safe(accent)}" stroke-width="4"/><rect x="20" y="20" width="88" height="88" rx="16" fill="none" stroke="${safe(accent)}" stroke-width="1.5"/>`,
    Diamond: `<path d="M64 8 L120 64 L64 120 L8 64 Z" fill="${safe(primary)}" stroke="${safe(accent)}" stroke-width="4"/>`,
  };
  return `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${frames[style] ?? frames.Crest}<text x="64" y="72" font-family="Arial" font-size="${text.length > 3 ? 30 : 40}" font-weight="800" text-anchor="middle" fill="${safe(accent)}">${safe(text)}</text><text x="64" y="96" font-family="Arial" font-size="9" font-weight="700" letter-spacing="1" text-anchor="middle" fill="${safe(accent)}">${safe(city)}</text></svg>`,
  )}`;
}

export function BadgeStudio({ team }: Props) {
  const [style, setStyle] = useState("Shield");
  const [preview, setPreview] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const src = preview ?? badgeSvg(team, style);
  return (
    <div className="card-pad" style={{ border: "1px solid var(--border)", borderRadius: 12, boxShadow: "none" }}>
      <div className="card-title"><Sparkles size={14} style={{ verticalAlign: -3 }} /> Badge studio</div>
      <p className="hint">Generates a professional badge from your team name, short code, colours and city. Image-model generation would require an external API key — this is deterministic and offline-safe.</p>
      <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        <img src={src} alt="Badge preview" style={{ width: 110, height: 110, borderRadius: 14 }} />
        <div>
          <div className="field"><label>Style</label><select className="select" value={style} onChange={(e) => { setStyle(e.target.value); setPreview(null); }}>{["Shield", "Circle", "Crest", "Diamond"].map((s) => <option key={s}>{s}</option>)}</select></div>
          <div style={{ display: "flex", gap: 8 }}><button className="btn btn-ghost btn-sm" onClick={() => setPreview(badgeSvg(team, style))}>Preview</button><button className="btn btn-primary btn-sm" onClick={() => { const data = badgeSvg(team, style); store.updateTeam(team.id, { logoDataUrl: data }); setMessage("Badge saved to team identity."); }}><Save size={13} /> Save badge</button></div>
        </div>
      </div>
      {message && <p className="hint" style={{ color: "#16a34a", fontWeight: 700, marginTop: 8 }}>{message}</p>}
    </div>
  );
}
