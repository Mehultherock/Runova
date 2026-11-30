import { ClipboardList, Plus, Trash2 } from "lucide-react";
import { store, useRunovaData } from "@/data/store";
import { navigate } from "@/router";

export function MatchesPage() {
  const { players, performances } = useRunovaData();
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "Unknown player";

  const sorted = [...performances].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Real records</div>
          <h1 className="page-title">Matches</h1>
          <p className="page-sub">
            Every performance you record is stored on this device and feeds the player career
            statistics and gauges.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate("/create-match")}>
          <Plus size={16} /> Create match
        </button>
      </div>

      <div className="card card-pad">
        <div className="card-head">
          <h3 className="card-title">Recorded performances</h3>
          <span className="badge">{sorted.length} records</span>
        </div>
        {sorted.length === 0 ? (
          <div className="empty">
            <ClipboardList size={30} />
            <h3>No matches yet</h3>
            <p>Create a match and score it to build real records here.</p>
            <button className="btn btn-primary" onClick={() => navigate("/create-match")}>Create a match</button>
          </div>
        ) : (
          <table>
            <thead>
              <tr><th>Match</th><th>Player</th><th>Date</th><th>Format</th><th>Batting</th><th>Bowling</th><th /></tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.id}>
                  <td><div className="row-title">{p.matchTitle}</div><div className="row-sub">vs {p.opponent} · {p.result}</div></td>
                  <td>{nameOf(p.playerId)}</td>
                  <td className="num">{p.date}</td>
                  <td>{p.format}</td>
                  <td className="num">{p.batting ? `${p.batting.runs} (${p.batting.balls})` : "—"}</td>
                  <td className="num">{p.bowling ? `${p.bowling.wickets}/${p.bowling.runsConceded}` : "—"}</td>
                  <td>
                    <button className="icon-btn" style={{ borderColor: "var(--border)", color: "var(--text-muted)", background: "transparent" }} title="Delete record" onClick={() => { if (confirm("Delete this performance?")) store.removePerformance(p.id); }}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
