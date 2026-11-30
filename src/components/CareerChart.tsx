interface Point { label: string; strikeRate: number; bowlingAvg: number | null }

export function CareerChart({ points }: { points: Point[] }) {
  if (points.length < 2) return <p className="hint">Record at least two matches to see the career progression chart.</p>;
  const w = 520, h = 200, pad = 34;
  const maxX = points.length - 1;
  const maxY = Math.max(120, ...points.map((p) => p.strikeRate));
  const xy = (i: number, value: number) => ({
    x: pad + (i / maxX) * (w - pad * 2),
    y: h - pad - (value / maxY) * (h - pad * 2),
  });
  const sr = points.map((p, i) => xy(i, p.strikeRate)).map((p) => `${p.x},${p.y}`).join(" ");
  const bowlPoints = points.filter((p) => p.bowlingAvg !== null);
  const bowl = bowlPoints.map((p) => {
    const i = points.indexOf(p);
    return xy(i, Math.min(maxY, (p.bowlingAvg ?? 0) * 4));
  }).map((p) => `${p.x},${p.y}`).join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", maxWidth: 620 }}>
        {[0, 1, 2, 3].map((i) => <line key={i} x1={pad} y1={pad + (i * (h - pad * 2)) / 3} x2={w - pad} y2={pad + (i * (h - pad * 2)) / 3} stroke="var(--border)" />)}
        <polyline fill="none" stroke="#c7f000" strokeWidth="2.5" points={sr} />
        {bowl && <polyline fill="none" stroke="#38bdf8" strokeWidth="2.5" points={bowl} />}
        <text x={pad} y={h - 8} fontSize="10" fill="var(--text-muted)">Oldest</text>
        <text x={w - pad - 34} y={h - 8} fontSize="10" fill="var(--text-muted)">Latest</text>
      </svg>
      <div className="wagon-legend"><span><i className="legend-dot" style={{ background: "#c7f000" }} /> Batting strike rate</span><span><i className="legend-dot" style={{ background: "#38bdf8" }} /> Bowling average (scaled)</span></div>
    </div>
  );
}
