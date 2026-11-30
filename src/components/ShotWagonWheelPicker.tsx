import { useRef, useState } from "react";
import { inferShot, SHOT_CATALOG } from "@/domain/matchRules";
import type { Shot } from "@/types";

interface Props {
  onPick: (shot: Shot) => void;
  shots?: { angle: number; depth: string; runs: number; type: string }[];
}

const sectors = [
  { label: "Fine Leg", angle: 315 }, { label: "Square Leg", angle: 270 },
  { label: "Mid-Wicket", angle: 225 }, { label: "Long-On", angle: 180 },
  { label: "Long-Off", angle: 135 }, { label: "Cover", angle: 90 },
  { label: "Point", angle: 45 }, { label: "Third Man", angle: 0 },
];

const rayColor = (runs: number) => runs === 6 ? "#c7f000" : runs === 4 ? "#38bdf8" : runs > 0 ? "#f59e0b" : "#64748b";

export function ShotWagonWheelPicker({ onPick, shots = [] }: Props) {
  const [selected, setSelected] = useState<Shot | null>(null);
  const dragging = useRef(false);

  const pickAt = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 260 - 130;
    const y = ((e.clientY - rect.top) / rect.height) * 260 - 130;
    const angle = Math.round((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    const distance = Math.sqrt(x * x + y * y) / 110;
    const depth = distance < 0.45 ? "near" : distance < 0.78 ? "mid" : "deep";
    const shot: Shot = { type: inferShot(angle, depth), angle, depth };
    setSelected(shot);
    onPick(shot);
  };

  const point = (angle: number, radius: number) => {
    const rad = (angle * Math.PI) / 180;
    return { x: 130 + Math.cos(rad) * radius, y: 130 + Math.sin(rad) * radius };
  };

  return (
    <div className="wagon-wrap">
      <div>
        <svg
          className="wagon-wheel draggable-wheel"
          viewBox="0 0 260 260"
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            pickAt(e);
          }}
          onPointerMove={(e) => { if (dragging.current) pickAt(e); }}
          onPointerUp={(e) => {
            dragging.current = false;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          }}
          onPointerCancel={() => { dragging.current = false; }}
        >
          <circle cx="130" cy="130" r="110" fill="rgba(148,163,184,0.06)" stroke="var(--border)" strokeWidth="2" />
          <circle cx="130" cy="130" r="72" fill="none" stroke="var(--border)" strokeDasharray="4 5" />
          <circle cx="130" cy="130" r="38" fill="none" stroke="var(--border)" strokeDasharray="4 5" />
          <line x1="130" y1="20" x2="130" y2="240" stroke="var(--border)" />
          <line x1="20" y1="130" x2="240" y2="130" stroke="var(--border)" />
          {sectors.map((s) => {
            const p = point(s.angle, 124);
            return <text key={s.label} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize="8" fill="var(--text-muted)">{s.label}</text>;
          })}
          {shots.map((shot, i) => {
            const radius = shot.depth === "deep" ? 106 : shot.depth === "mid" ? 72 : 38;
            const end = point(shot.angle, radius);
            return <line key={i} x1="130" y1="130" x2={end.x} y2={end.y} stroke={rayColor(shot.runs)} strokeWidth={shot.runs >= 4 ? 3 : 2} opacity="0.8" />;
          })}
          {selected && (() => {
            const p = point(selected.angle, selected.depth === "deep" ? 106 : selected.depth === "mid" ? 72 : 38);
            return <><line x1="130" y1="130" x2={p.x} y2={p.y} stroke="#fff" strokeWidth="1.5" strokeDasharray="4 3" /><circle cx={p.x} cy={p.y} r="6" fill="#fff" /></>;
          })()}
          <circle cx="130" cy="130" r="6" fill="var(--lime)" />
        </svg>
        <div className="wagon-legend">
          <span><i className="legend-dot" style={{ background: "#c7f000" }} /> Six</span>
          <span><i className="legend-dot" style={{ background: "#38bdf8" }} /> Four</span>
          <span><i className="legend-dot" style={{ background: "#f59e0b" }} /> 1–3</span>
          <span><i className="legend-dot" style={{ background: "#64748b" }} /> Dot</span>
        </div>
        <p className="hint" style={{ marginTop: 6 }}>Tap or drag across the wheel to place the shot.</p>
      </div>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div className="field">
          <label>Shot catalog ({SHOT_CATALOG.length} shots)</label>
          <select className="select" value={selected?.type ?? ""} onChange={(e) => {
            const next = { ...(selected ?? { angle: 90, depth: "mid" as const }), type: e.target.value };
            setSelected(next); onPick(next);
          }}>
            <option value="" disabled>Select a shot or drag on the wheel</option>
            {SHOT_CATALOG.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        {selected ? (
          <div className="hint" style={{ fontSize: 13 }}>
            Selected <b>{selected.type}</b> · {selected.angle}° · {selected.depth} region. Drag to change direction and depth.
          </div>
        ) : (
          <p className="hint">Tap or drag a fielding sector on the wheel to log direction and depth. Shot type is inferred automatically and can be overridden here.</p>
        )}
      </div>
    </div>
  );
}
