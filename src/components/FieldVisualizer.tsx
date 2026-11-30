import { useState } from "react";

const DEFAULT_FIELDS = [
  { id: "slip", label: "Slip", x: 70, y: 26 },
  { id: "gully", label: "Gully", x: 62, y: 40 },
  { id: "point", label: "Point", x: 42, y: 52 },
  { id: "cover", label: "Cover", x: 26, y: 44 },
  { id: "midoff", label: "Mid-off", x: 12, y: 32 },
  { id: "midwicket", label: "Mid-wicket", x: 12, y: 68 },
  { id: "squareleg", label: "Square leg", x: 42, y: 22 },
  { id: "fineleg", label: "Fine leg", x: 70, y: 12 },
];

export function FieldVisualizer() {
  const [fielders, setFielders] = useState(DEFAULT_FIELDS);
  const [dragging, setDragging] = useState<string | null>(null);
  return (
    <div>
      <svg viewBox="0 0 100 90" style={{ width: "100%", maxWidth: 280, touchAction: "none" }}
        onPointerMove={(e) => {
          if (!dragging) return;
          const r = e.currentTarget.getBoundingClientRect();
          const x = Math.max(3, Math.min(97, ((e.clientX - r.left) / r.width) * 100));
          const y = Math.max(3, Math.min(87, ((e.clientY - r.top) / r.height) * 90));
          setFielders((list) => list.map((f) => (f.id === dragging ? { ...f, x, y } : f)));
        }}
        onPointerUp={() => setDragging(null)}
        onPointerLeave={() => setDragging(null)}
      >
        <ellipse cx="50" cy="45" rx="46" ry="42" fill="rgba(148,163,184,0.08)" stroke="var(--border)" />
        <rect x="44" y="40" width="12" height="10" fill="rgba(199,240,0,0.2)" stroke="var(--lime)" />
        {fielders.map((f) => <g key={f.id} onPointerDown={() => setDragging(f.id)} style={{ cursor: "grab" }}>
          <circle cx={f.x} cy={f.y} r="2.6" fill="#c7f000" stroke="#0B1220" />
          <text x={f.x} y={f.y - 4} fontSize="2.4" textAnchor="middle" fill="var(--text-muted)">{f.label}</text>
        </g>)}
      </svg>
      <p className="hint">Drag fielders to set the field for the next delivery.</p>
    </div>
  );
}
