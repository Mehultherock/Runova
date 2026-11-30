import { useRef, useState } from "react";
import type { PitchLocation } from "@/types";

interface Props {
  onPick: (location: PitchLocation) => void;
  points?: { line: number; length: number; label: string; runs: number }[];
}

export function PitchMapPicker({ onPick, points = [] }: Props) {
  const [selected, setSelected] = useState<PitchLocation | null>(null);
  const drag = useRef(false);
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * 100);
    const y = Math.round(((e.clientY - r.top) / r.height) * 100);
    const location = { line: Math.max(0, Math.min(100, x)), length: Math.max(0, Math.min(100, y)) };
    setSelected(location); onPick(location);
  };
  return (
    <div>
      <svg
        viewBox="0 0 200 200" style={{ width: 200, maxWidth: "100%", touchAction: "none", userSelect: "none", cursor: "crosshair" }}
        onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
        onPointerMove={(e) => { if (drag.current) pick(e); }}
        onPointerUp={(e) => { drag.current = false; if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); }}
      >
        <rect x="20" y="20" width="160" height="160" rx="8" fill="rgba(148,163,184,0.1)" stroke="var(--border)" />
        <rect x="70" y="20" width="60" height="18" fill="rgba(199,240,0,0.18)" stroke="var(--lime)" />
        <rect x="85" y="150" width="30" height="12" fill="rgba(199,240,0,0.18)" stroke="var(--lime)" />
        <line x1="100" y1="38" x2="100" y2="150" stroke="var(--border)" strokeDasharray="4 4" />
        {points.map((p, i) => <circle key={i} cx={20 + (p.line / 100) * 160} cy={20 + (p.length / 100) * 160} r="4" fill={p.runs >= 4 ? "#c7f000" : p.runs > 0 ? "#f59e0b" : "#94a3b8"} opacity="0.85"><title>{`${p.label}: ${p.runs} runs`}</title></circle>)}
        {selected && <circle cx={20 + (selected.line / 100) * 160} cy={20 + (selected.length / 100) * 160} r="7" fill="none" stroke="#fff" strokeWidth="2" />}
      </svg>
      <p className="hint">{selected ? `Line ${selected.line}% · Length ${selected.length}%` : "Tap the pitch to record line and length for the next ball."}</p>
    </div>
  );
}
