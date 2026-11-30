import { useMemo } from "react";
import { replayMatchEvents } from "@/domain/scoringEngine";
import { calculateCareerStats } from "@/domain/stats";
import { useRunovaData } from "@/data/store";
import { navigate } from "@/router";

function Shell({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <div className="public-shell">
      <div className="container" style={{ padding: "24px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <button className="brand" style={{ background: "none", border: 0, color: "inherit", cursor: "pointer" }} onClick={() => navigate("/")}>
            <span className="brand-mark">R</span><span className="brand-name">RUNOVA</span>
          </button>
          <span className="badge badge-lime">Public view · no login</span>
        </div>
        <div className="card card-pad">
          <h1 className="page-title">{title}</h1>
          {children}
        </div>
        <p className="hint" style={{ textAlign: "center", marginTop: 16 }}>Public records are computed only from data shared by their owner.</p>
      </div>
    </div>
  );
}

export function PublicScorecardPage({ matchId }: { matchId: string }) {
  const { matches } = useRunovaData();
  const match = matches.find((m) => m.id === matchId);
  const state = useMemo(() => (match ? replayMatchEvents(match.config, match.events) : null), [match]);
  if (!match || !state) return <Shell title="Match not found"><p className="hint">This match is not available or was removed.</p></Shell>;
  const cfg = match.config;
  return (
    <Shell title={cfg.title}>
      <p className="hint" style={{ marginBottom: 18 }}>{cfg.format} · {cfg.overs} overs · {cfg.venue} · {state.result ?? "Live"}</p>
      <div className="grid-2">
        {[1, 2].map((n) => {
          const inn = state.innings[n - 1];
          const name = n === 1 ? cfg.teamA.name : cfg.teamB.name;
          return (
            <div key={n}>
              <div className="row-title">{name} — {inn.runs}/{inn.wickets}</div>
              <table style={{ marginTop: 8 }}>
                <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th></tr></thead>
                <tbody>{inn.batters.map((b) => <tr key={b.name}><td>{b.name}{b.out ? ` (${b.dismissal})` : " *"}</td><td className="num">{b.runs}</td><td className="num">{b.balls}</td><td className="num">{b.fours}</td><td className="num">{b.sixes}</td></tr>)}</tbody>
              </table>
              <div className="row-title" style={{ marginTop: 12 }}>Bowling</div>
              <table><thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th></tr></thead><tbody>{inn.bowlers.map((b) => <tr key={b.name}><td>{b.name}</td><td className="num">{(b.balls / 6).toFixed(1)}</td><td className="num">{b.runs}</td><td className="num">{b.wickets}</td></tr>)}</tbody></table>
            </div>
          );
        })}
      </div>
      <p className="hint" style={{ marginTop: 16 }}>Toss: {state.firstBatting === "A" ? cfg.teamA.name : cfg.teamB.name} chose to {cfg.tossDecision}.</p>
    </Shell>
  );
}

export function PublicPlayerPage({ playerId }: { playerId: string }) {
  const { players, performances } = useRunovaData();
  const player = players.find((p) => p.id === playerId);
  if (!player) return <Shell title="Player not found"><p className="hint">This passport is not available.</p></Shell>;
  const stats = calculateCareerStats(player, performances);
  return (
    <Shell title={player.name}>
      <p className="hint">{player.signUpNo} · {player.role} · {player.battingStyle} · {player.bowlingStyle}</p>
      <div className="stat-tiles" style={{ marginTop: 18 }}>
        <div className="stat-tile"><div className="stat-label">Matches</div><div className="stat-value num">{stats.matches}</div></div>
        <div className="stat-tile"><div className="stat-label">Runs</div><div className="stat-value num">{stats.batting.runs}</div></div>
        <div className="stat-tile"><div className="stat-label">Batting avg</div><div className="stat-value num">{stats.batting.average ?? "—"}</div></div>
        <div className="stat-tile"><div className="stat-label">Wickets</div><div className="stat-value num">{stats.bowling.wickets}</div></div>
        <div className="stat-tile"><div className="stat-label">Bowling SR</div><div className="stat-value num">{stats.bowling.strikeRate ?? "—"}</div></div>
        <div className="stat-tile"><div className="stat-label">Best score</div><div className="stat-value num">{stats.batting.highestScore}</div></div>
      </div>
    </Shell>
  );
}

export function OverlayPage({ matchId }: { matchId: string }) {
  const { matches } = useRunovaData();
  const match = matches.find((m) => m.id === matchId);
  const state = useMemo(() => (match ? replayMatchEvents(match.config, match.events) : null), [match]);
  if (!match || !state) return <div style={{ background: "transparent", color: "#fff", fontFamily: "Arial", padding: 12 }}>No match</div>;
  const cfg = match.config;
  const inn = state.innings[state.activeInnings - 1];
  const theme = new URLSearchParams((window.location.hash.split("?")[1] ?? "")).get("theme") ?? "lime";
  const last = inn.allBalls[inn.allBalls.length - 1];
  const banner = last?.wicket ? "WICKET!" : last?.runs === 6 ? "SIX!" : last?.runs === 4 ? "FOUR!" : "";
  return (
    <div className={`obs-overlay obs-${theme}`}>
      <div className="obs-team"><span>{cfg.teamA.name.slice(0, 3).toUpperCase()}</span><b className="num">{state.innings[0].runs}/{state.innings[0].wickets}</b></div>
      <div className="obs-team"><span>{cfg.teamB.name.slice(0, 3).toUpperCase()}</span><b className="num">{state.innings[1].runs}/{state.innings[1].wickets}</b></div>
      <div className="obs-meta">{Math.floor(inn.legalBalls / 6)}.{inn.legalBalls % 6} ov · RR {inn.legalBalls ? ((inn.runs / inn.legalBalls) * 6).toFixed(2) : "0.00"}{state.target ? ` · Target ${state.target}` : ""}</div>
      <div className="obs-meta">{inn.striker} {inn.batters.find((b) => b.name === inn.striker)?.runs ?? 0}* · {inn.bowler} {inn.bowlers.find((b) => b.name === inn.bowler)?.wickets ?? 0}/{inn.bowlers.find((b) => b.name === inn.bowler)?.runs ?? 0}</div>
      <div className="obs-ticker">{inn.recentBalls.slice(-12).map((b) => <span key={b.seq}>{b.wicket ? "W" : b.runs}</span>)}</div>
      {banner && <div className={`obs-banner ${banner === "SIX!" ? "six" : banner === "WICKET!" ? "wicket" : ""}`}>{banner}</div>}
      <div className="obs-themes"><a href={`#/overlay/${match.id}?theme=lime`}>lime</a><a href={`#/overlay/${match.id}?theme=red`}>red</a><a href={`#/overlay/${match.id}?theme=cyan`}>cyan</a></div>
    </div>
  );
}
