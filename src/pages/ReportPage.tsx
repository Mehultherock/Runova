import { useMemo } from "react";
import { Printer } from "lucide-react";
import { useRunovaData } from "@/data/store";
import { replayMatchEvents } from "@/domain/scoringEngine";
import { matchHighlights } from "@/domain/insights";
import { matchAwards } from "@/domain/matchAwards";
import { navigate } from "@/router";

const rate = (r: number, b: number) => (b ? ((r / b) * 6).toFixed(2) : "0.00");

export function ReportPage({ matchId }: { matchId: string }) {
  const { matches } = useRunovaData();
  const match = matches.find((m) => m.id === matchId);
  const state = useMemo(() => (match ? replayMatchEvents(match.config, match.events) : null), [match]);

  if (!match || !state) return <div className="card card-pad empty"><h3>Match not found</h3><button className="btn btn-ghost" onClick={() => navigate("/")}>Home</button></div>;
  const cfg = match.config;
  const mvp = matchAwards(state, cfg, [match]).playerOfMatch;
  const highlights = matchHighlights(state, cfg);

  return (
    <div className="report-shell">
      <div className="report-actions">
        <button className="btn btn-dark" onClick={() => window.print()}><Printer size={15} /> Print / Save PDF</button>
        <button className="btn btn-ghost" onClick={() => navigate(`/matches/${match.id}`)}>Back to match</button>
      </div>

      <article className="report-page">
        <header className="report-header">
          <div className="report-brand"><span className="report-mark">R</span><div><b>RUNOVA</b><small>EVERY BALL. COUNTED RIGHT.</small></div></div>
          <div className="report-kicker">MATCH REPORT · {cfg.format.toUpperCase()}</div>
          <h1>{cfg.title}</h1>
          <p>{cfg.venue}, {cfg.region} · {cfg.date} · {cfg.time} · {cfg.overs} overs · {cfg.ballType}</p>
          <div className="report-result">{state.result ?? "Match in progress"}</div>
        </header>

        <section className="report-section">
          <div className="report-section-title">Match summary</div>
          <div className="report-summary">
            <div><span>{cfg.teamA.name}</span><strong className="num">{state.innings[0].runs}/{state.innings[0].wickets}</strong><small>{Math.floor(state.innings[0].legalBalls / 6)}.{state.innings[0].legalBalls % 6} ov · RR {rate(state.innings[0].runs, state.innings[0].legalBalls)}</small></div>
            <div><span>{cfg.teamB.name}</span><strong className="num">{state.innings[1].runs}/{state.innings[1].wickets}</strong><small>{Math.floor(state.innings[1].legalBalls / 6)}.{state.innings[1].legalBalls % 6} ov · RR {rate(state.innings[1].runs, state.innings[1].legalBalls)}</small></div>
          </div>
          <p className="report-note">Toss: {(state.firstBatting === "A" ? cfg.teamA.name : cfg.teamB.name)} won the toss and chose to {cfg.tossDecision}. Powerplay {cfg.powerplayOvers} overs · Bowler quota {cfg.maxOversPerBowler} overs · {cfg.tournamentName ?? "Non-tournament match"}. Free hit after no-ball is always on.</p>
          {cfg.houseRules && <p className="report-note">Ground rules: {cfg.houseRules}</p>}
          {(cfg.commonPlayer || cfg.lastManStanding || cfg.superOver) && <p className="report-note">House rules: {[cfg.commonPlayer && "Common player", cfg.lastManStanding && "Last Man Standing", cfg.superOver && "Super Over on tie"].filter(Boolean).join(" · ")}</p>}
        </section>

        {[1, 2].map((n) => {
          const inn = state.innings[n - 1];
          const name = n === 1 ? cfg.teamA.name : cfg.teamB.name;
          return (
            <section className="report-section" key={n}>
              <div className="report-section-title">{name} — innings</div>
              <div className="report-cols">
                <div>
                  <table className="report-table">
                    <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th><th>Dismissal</th></tr></thead>
                    <tbody>{inn.batters.map((b) => <tr key={b.name}><td>{b.name}{!b.out && (b.balls > 0 || b.runs > 0) ? " *" : ""}</td><td className="num">{b.runs}</td><td className="num">{b.balls}</td><td className="num">{b.fours}</td><td className="num">{b.sixes}</td><td className="num">{rate(b.runs, b.balls)}</td><td>{b.out ? b.dismissal : "not out"}</td></tr>)}</tbody>
                  </table>
                  <p className="report-note">Extras: wd {inn.extras.wides}, nb {inn.extras.noBalls}, b {inn.extras.byes}, lb {inn.extras.legByes}, p {inn.extras.penalty} · Total {inn.runs}/{inn.wickets}</p>
                </div>
                <div>
                  <table className="report-table">
                    <thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
                    <tbody>{inn.bowlers.map((b) => <tr key={b.name}><td>{b.name}</td><td className="num">{(b.balls / 6).toFixed(1)}</td><td className="num">{b.runs}</td><td className="num">{b.wickets}</td><td className="num">{rate(b.runs, b.balls)}</td></tr>)}</tbody>
                  </table>
                  <p className="report-note">Fall of wickets: {inn.fallOfWickets.length ? inn.fallOfWickets.map((f) => `${f.batter} ${f.runs}/${f.over}`).join(" · ") : "None"}</p>
                </div>
              </div>
            </section>
          );
        })}

        {mvp && <section className="report-section"><div className="report-section-title">Player of the Match — impact based</div><p className="report-mvp">{mvp.name} <span className="num">{mvp.title}</span> · {mvp.detail} · impact score {mvp.score.toFixed(1)}</p></section>}

        <section className="report-section">
          <div className="report-section-title">Key moments</div>
          <ul className="report-list">{highlights.length ? highlights.map((h, i) => <li key={i}>{h}</li>) : <li>No key moments recorded yet.</li>}</ul>
        </section>

        <section className="report-section">
          <div className="report-section-title">Wagon wheel — {cfg.teamA.name}</div>
          <svg viewBox="0 0 260 260" className="report-wagon">
            <circle cx="130" cy="130" r="110" fill="none" stroke="#cbd5e1" />
            <circle cx="130" cy="130" r="72" fill="none" stroke="#e2e8f0" strokeDasharray="4 4" />
            {state.innings[0].shots.map((s, i) => {
              const rad = (s.angle * Math.PI) / 180;
              const r = s.depth === "deep" ? 106 : s.depth === "mid" ? 72 : 38;
              return <line key={i} x1="130" y1="130" x2={130 + Math.cos(rad) * r} y2={130 + Math.sin(rad) * r} stroke={s.runs === 6 ? "#65a300" : s.runs === 4 ? "#2563eb" : "#94a3b8"} strokeWidth={s.runs >= 4 ? 3 : 2} />;
            })}
            <circle cx="130" cy="130" r="5" fill="#0B1220" />
          </svg>
        </section>

        <footer className="report-footer">Generated by RUNOVA from recorded match events · {new Date().toLocaleDateString()} · runova.app</footer>
      </article>
    </div>
  );
}
