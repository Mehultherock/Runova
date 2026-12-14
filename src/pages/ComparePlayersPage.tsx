import { useMemo, useState } from "react";
import { ArrowLeft, GitCompare } from "lucide-react";
import { useRunovaData } from "@/data/store";
import { calculateCareerStats } from "@/domain/stats";
import { headToHead } from "@/domain/h2h";
import { badgesFor } from "@/domain/badges";
import { navigate } from "@/router";

export function ComparePlayersPage() {
  const { players, performances } = useRunovaData();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const sa = useMemo(() => players.find((p) => p.id === a), [players, a]);
  const sb = useMemo(() => players.find((p) => p.id === b), [players, b]);
  const sta = useMemo(() => (sa ? calculateCareerStats(sa, performances) : null), [sa, performances]);
  const stb = useMemo(() => (sb ? calculateCareerStats(sb, performances) : null), [sb, performances]);
  const h2h = useMemo(() => (sa && sb ? headToHead(performances.filter((p) => p.playerId === sa.id), performances.filter((p) => p.playerId === sb.id)) : null), [sa, sb, performances]);

  const rows: { label: string; get: (s: NonNullable<typeof sta>) => string | number; higher?: boolean }[] = [
    { label: "Matches", get: (s) => s.matches },
    { label: "Runs", get: (s) => s.batting.runs },
    { label: "Batting average", get: (s) => s.batting.average ?? "—" },
    { label: "Strike rate", get: (s) => s.batting.strikeRate ?? "—" },
    { label: "Highest score", get: (s) => s.batting.highestScore },
    { label: "Fours", get: (s) => s.batting.fours },
    { label: "Sixes", get: (s) => s.batting.sixes },
    { label: "Wickets", get: (s) => s.bowling.wickets },
    { label: "Bowling average", get: (s) => s.bowling.average ?? "—" },
    { label: "Bowling strike rate", get: (s) => s.bowling.strikeRate ?? "—" },
    { label: "Economy", get: (s) => s.bowling.economy ?? "—" },
    { label: "Catches", get: (s) => s.fielding.catches },
  ];

  return (
    <>
      <button className="back-link" onClick={() => navigate("/players")}><ArrowLeft size={14} /> Players</button>
      <div className="page-head"><div><div className="eyebrow">Career comparison</div><h1 className="page-title">Player vs player</h1><p className="page-sub">Side-by-side career figures with sample sizes, so no comparison is made without context.</p></div></div>
      <div className="card card-pad">
        <div className="form-grid">
          <div className="field"><label>Player A</label><select className="select" value={a} onChange={(e) => setA(e.target.value)}><option value="">Select</option>{players.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.signUpNo}</option>)}</select></div>
          <div className="field"><label>Player B</label><select className="select" value={b} onChange={(e) => setB(e.target.value)}><option value="">Select</option>{players.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.signUpNo}</option>)}</select></div>
        </div>
        {sta && stb && sa && sb ? (
          <>
            <p className="hint" style={{ marginTop: 12 }}><GitCompare size={12} style={{ verticalAlign: -2 }} /> Sample: {sa.name} — {sta.batting.innings} batting innings / {sta.bowling.wickets} wickets · {sb.name} — {stb.batting.innings} batting innings / {stb.bowling.wickets} wickets. All formats combined.</p>
            <table style={{ marginTop: 12 }}>
              <thead><tr><th>Metric</th><th>{sa.name}</th><th>{sb.name}</th></tr></thead>
              <tbody>{rows.map((r) => <tr key={r.label}><td>{r.label}</td><td className="num">{r.get(sta)}</td><td className="num">{r.get(stb)}</td></tr>)}</tbody>
            </table>
            {h2h && <div className="card card-pad" style={{ marginTop: 14 }}>
              <div className="card-head"><h3 className="card-title">Head to head</h3><span className="badge badge-lime num">{h2h.meetings} matches</span></div>
              <div className="stat-tiles" style={{ marginTop: 10 }}>
                <div className="stat-tile"><div className="stat-label">Runs — {sa.name}</div><div className="stat-value num">{h2h.aRuns}</div></div>
                <div className="stat-tile"><div className="stat-label">Runs — {sb.name}</div><div className="stat-value num">{h2h.bRuns}</div></div>
                <div className="stat-tile"><div className="stat-label">Wickets — {sa.name}</div><div className="stat-value num">{h2h.aWickets}</div></div>
                <div className="stat-tile"><div className="stat-label">Wickets — {sb.name}</div><div className="stat-value num">{h2h.bWickets}</div></div>
              </div>
              <p className="hint" style={{ marginTop: 8 }}>Best in shared matches: {sa.name} <b className="num">{h2h.aBest}</b> · {sb.name} <b className="num">{h2h.bBest}</b></p>
            </div>}
            <div className="grid-2" style={{ marginTop: 16 }}>
              <div><div className="card-title">{sa.name} badges</div><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{badgesFor(sta).filter((x) => x.unlocked).map((x) => <span key={x.id} className="badge badge-lime">{x.label}</span>)}</div></div>
              <div><div className="card-title">{sb.name} badges</div><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{badgesFor(stb).filter((x) => x.unlocked).map((x) => <span key={x.id} className="badge badge-lime">{x.label}</span>)}</div></div>
            </div>
          </>
        ) : <p className="hint" style={{ marginTop: 12 }}>Select two players to compare their recorded careers.</p>}
      </div>
    </>
  );
}
