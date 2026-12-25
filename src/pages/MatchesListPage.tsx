import { ClipboardList, Plus, Trash2 } from "lucide-react";
import { store, useRunovaData } from "@/data/store";
import { replayMatchEvents } from "@/domain/scoringEngine";
import { navigate } from "@/router";

export function MatchesListPage() {
  const { matches } = useRunovaData();
  const sorted = [...matches].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Match history</div><h1 className="page-title">Matches</h1><p className="page-sub">Every match is stored with its full event history. Open one to score or review it.</p></div>
        <button className="btn btn-primary" onClick={() => navigate("/create-match")}><Plus size={16} /> Create match</button>
      </div>
      <div className="card card-pad">
        <div className="card-head"><h3 className="card-title">All matches</h3><span className="badge">{sorted.length}</span></div>
        {sorted.length === 0 ? (
          <div className="empty"><ClipboardList size={30} /><h3>No matches yet</h3><p>Create a match from your teams to start scoring.</p><button className="btn btn-primary" onClick={() => navigate("/create-match")}>Create a match</button></div>
        ) : sorted.map((m) => {
          const s = replayMatchEvents(m.config, m.events);
          const first = s.firstBatting === "A" ? m.config.teamA.name : m.config.teamB.name;
          return (
            <div className="list-row" key={m.id}>
              <div className="avatar">M</div>
              <div className="row-main"><div className="row-title">{m.config.title} {m.parentMatchId && <span className="badge badge-lime">Super Over · linked</span>}</div><div className="row-sub">{m.config.date} · {first} · {m.config.format} · {m.config.overs} ov · {s.result ?? (m.status === "live" ? "Live" : m.status)}</div></div>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/matches/${m.id}/score`)}>Score</button>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/matches/${m.id}`)}>Centre</button>
              <button className="icon-btn" style={{ borderColor: "var(--border)", color: "var(--text-muted)", background: "transparent" }} title="Delete match" onClick={() => { if (confirm("Delete this match and its event history?")) store.removeMatch(m.id); }}><Trash2 size={14} /></button>
            </div>
          );
        })}
      </div>
    </>
  );
}
