import { useEffect, useMemo, useState } from "react";
import { powerplayStatus, replayMatchEvents, targetInfo } from "@/domain/scoringEngine";
import { matchAwards } from "@/domain/matchAwards";
import { calculateCareerStats } from "@/domain/stats";
import { useRunovaData } from "@/data/store";
import { api } from "@/lib/api";
import type { Match, Tournament } from "@/types";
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
  const local = matches.find((m) => m.id === matchId);
  const [remote, setRemote] = useState<Match | null>(null);
  const [loading, setLoading] = useState(!local);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = (first: boolean) => {
      if (first) setLoading(true);
      void api.request<{ match: Match; updatedAt?: string }>(`/public/match/${encodeURIComponent(matchId)}?t=${Date.now()}`, { auth: false })
        .then((result) => {
          if (!alive) return;
          setRemote(result.match);
          setUpdatedAt(result.updatedAt ?? new Date().toISOString());
        })
        .catch(() => { if (alive && first) setRemote(null); })
        .finally(() => { if (alive && first) setLoading(false); });
    };
    load(true);
    const timer = window.setInterval(() => load(false), 5_000);
    const refresh = () => { if (document.visibilityState === "visible") load(false); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [matchId]);

  const match = local ?? remote;
  const state = useMemo(() => (match ? replayMatchEvents(match.config, match.events) : null), [match]);
  if (!match || !state) return <Shell title={loading ? "Loading scorecard…" : "Match not found"}>
    {loading ? <div className="stack" style={{ gap: 10 }}><div className="skeleton" style={{ width: "60%" }} /><div className="skeleton" /><div className="skeleton" style={{ width: "80%" }} /></div> : <p className="hint">This match is not available or was removed.</p>}
  </Shell>;
  const cfg = match.config;
  const active = state.innings[state.activeInnings - 1];
  const power = powerplayStatus(cfg, active.legalBalls);
  const rr = active.legalBalls ? (active.runs / (active.legalBalls / 6)).toFixed(2) : "0.00";
  return (
    <Shell title={cfg.title}>
      <div className="live-score-hero">
        <div><span className="stat-label">Live score</span><div className="score-line num">{active.runs}/{active.wickets} <span className="overs">{Math.floor(active.legalBalls / 6)}.{active.legalBalls % 6} ov</span></div></div>
        <div><span className="stat-label">Run rate</span><div className="stat-value num">{rr}</div></div>
        {state.target !== null && <div><span className="stat-label">Target</span><div className="stat-value num">{state.target}</div></div>}
        {(() => { const t = targetInfo(state, cfg); return t.target !== null ? <div><span className="stat-label">Need {t.runsNeeded} off {t.ballsLeft}</span><div className="stat-value num">RRR {t.rrr}</div></div> : null; })()}
      </div>
      {match.summary && <div className="inline-panel" style={{ marginTop: 12 }}><div className="card-title">Match summary</div><p className="hint" style={{ whiteSpace: "pre-line" }}>{match.summary}</p></div>}
      <div className="chip-row" style={{ margin: "10px 0 18px" }}>
        {match.status === "live" && !state.result && <span className="live-pill"><i /> LIVE</span>}

        <span className="badge badge-lime">{cfg.format} · {cfg.overs} overs</span>
        {power.active && <span className="badge badge-lime">Powerplay · {power.over}/{power.total}</span>}
        {state.freeHit && <span className="badge badge-lime">Free hit</span>}
        {state.result && <span className="badge">{state.result}</span>}
        {matchAwards(state, cfg, [match]).playerOfMatch && <span className="badge badge-lime">POM · {matchAwards(state, cfg, [match]).playerOfMatch!.name}</span>}
      </div>
      <div className="grid-2">
        {[1, 2].map((n) => {
          const inn = state.innings[n - 1];
          const name = n === 1 ? cfg.teamA.name : cfg.teamB.name;
          return (
            <div key={n}>
              <div className="row-title">{name} — {inn.runs}/{inn.wickets}</div>
              <table style={{ marginTop: 8 }}>
                <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th></tr></thead>
                <tbody>{inn.batters.map((b) => <tr key={b.name}><td>{b.name}{b.out ? ` (${b.dismissal})` : b.retiredHurt ? " (retired hurt)" : " *"}</td><td className="num">{b.runs}</td><td className="num">{b.balls}</td><td className="num">{b.fours}</td><td className="num">{b.sixes}</td></tr>)}</tbody>
              </table>
              <div className="row-title" style={{ marginTop: 12 }}>Bowling</div>
              <table><thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th></tr></thead><tbody>{inn.bowlers.map((b) => <tr key={b.name}><td>{b.name}</td><td className="num">{(b.balls / 6).toFixed(1)}</td><td className="num">{b.runs}</td><td className="num">{b.wickets}</td></tr>)}</tbody></table>
            </div>
          );
        })}
      </div>
      <div className="grid-2" style={{ marginTop: 16 }}>
        <div>
          <div className="card-title">Recent balls</div>
          <div className="recent-ball-strip" style={{ marginTop: 8 }}>{active.recentBalls.length ? active.recentBalls.map((b) => <span key={b.seq} className={`ball ${b.wicket ? "wicket" : b.runs === 6 ? "six" : b.runs === 4 ? "boundary" : ""}`}>{b.wicket ? "W" : b.runs}</span>) : <span className="hint">No deliveries yet</span>}</div>
        </div>
        <div>
          <div className="card-title">Fall of wickets</div>
          <p className="hint" style={{ marginTop: 8 }}>{active.fallOfWickets.length ? active.fallOfWickets.map((f) => `${f.wicket}/${f.runs} (${f.batter}, ${f.over})`).join(" · ") : "No wickets yet"}</p>
        </div>
      </div>
      <div style={{ marginTop: 16 }}>
        <div className="card-title">Ball-by-ball commentary</div>
        {active.allBalls.length === 0 ? <p className="hint">No deliveries yet.</p> : <div className="stack" style={{ gap: 4, marginTop: 6 }}>
          {active.allBalls.slice(-15).map((b) => <div className="list-row" key={b.seq}><span className="badge num">{b.commentary.split(":")[0]}</span><div className="row-main"><div className="row-title" style={{ fontSize: 12 }}>{b.commentary}</div></div><span className="badge num">{b.runs}</span></div>)}
        </div>}
      </div>
      <p className="hint" style={{ marginTop: 16 }}>Toss: {state.firstBatting === "A" ? cfg.teamA.name : cfg.teamB.name} chose to {cfg.tossDecision}. <span className="badge badge-lime">Auto-updating</span> {updatedAt ? `Last update ${new Date(updatedAt).toLocaleTimeString()}` : "Waiting for first sync"}</p>
    </Shell>
  );
}

type PublicTournament = Tournament & { teams?: { id: string; name: string }[]; matches?: Match[] };

export function PublicTournamentPage({ tournamentId }: { tournamentId: string }) {
  const [snap, setSnap] = useState<PublicTournament | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () => {
      void api.request<{ tournament: PublicTournament }>(`/public/tournament/${encodeURIComponent(tournamentId)}?t=${Date.now()}`, { auth: false })
        .then((r) => { if (alive) { setSnap(r.tournament); setMissing(false); } })
        .catch(() => { if (alive) setMissing(true); });
    };
    load();
    const timer = window.setInterval(load, 30_000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [tournamentId]);

  if (!snap) return <Shell title={missing ? "Tournament not found" : "Loading tournament…"}><p className="hint">{missing ? "This tournament is not available." : "Fetching the public tournament page."}</p></Shell>;
  const cfgPoints = snap.pointsConfig ?? { win: 2, tie: 1, noResult: 1, bonus: 0 };
  const names = new Map((snap.teams ?? []).map((t) => [t.id, t.name]));
  const rows = (snap.teams ?? []).map((t) => ({ name: t.name, p: 0, w: 0, l: 0, dr: 0, rf: 0, ra: 0, bf: 0, ba: 0, pts: 0, nrr: 0 }));
  const rowFor = (name: string) => rows.find((r) => r.name === name);
  for (const m of snap.matches ?? []) {
    if (m.status !== "completed") continue;
    const s = replayMatchEvents(m.config, m.events);
    const a = names.get(m.config.teamA.teamId ?? "") ?? m.config.teamA.name;
    const b = names.get(m.config.teamB.teamId ?? "") ?? m.config.teamB.name;
    const first = s.firstBatting === "A" ? a : b;
    const second = first === a ? b : a;
    const i1 = s.innings[0], i2 = s.innings[1];
    const r1 = rowFor(first), r2 = rowFor(second);
    if (r1 && r2) {
      r1.p += 1; r2.p += 1;
      r1.rf += i1.runs; r1.bf += i1.legalBalls; r1.ra += i2.runs; r1.ba += i2.legalBalls;
      r2.rf += i2.runs; r2.bf += i2.legalBalls; r2.ra += i1.runs; r2.ba += i1.legalBalls;
      if (i1.runs === i2.runs) { r1.dr += 1; r2.dr += 1; r1.pts += cfgPoints.tie; r2.pts += cfgPoints.tie; }
      else if (i1.runs > i2.runs) { r1.w += 1; r1.pts += cfgPoints.win; r2.l += 1; }
      else { r2.w += 1; r2.pts += cfgPoints.win; r1.l += 1; }
    }
  }
  rows.forEach((r) => { r.nrr = (r.bf ? r.rf / (r.bf / 6) : 0) - (r.ba ? r.ra / (r.ba / 6) : 0); });
  rows.sort((x, y) => y.pts - x.pts || y.nrr - x.nrr);
  const s6 = (v: number) => (Math.round(v * 100) / 100).toFixed(2);

  return <Shell title={snap.name}>
    <div className="chip-row" style={{ marginBottom: 16 }}>
      <span className="badge badge-lime">{snap.format}</span>
      {snap.season && <span className="badge">{snap.season}</span>}
      <span className="badge badge-lime">Auto-updating</span>
    </div>
    {snap.description && <p className="hint">{snap.description}</p>}
    {snap.rulesText && <p className="hint" style={{ marginTop: 8 }}>Rules: {snap.rulesText}</p>}
    <div className="card-title" style={{ marginTop: 18 }}>Points table</div>
    <table style={{ marginTop: 8 }}><thead><tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr></thead><tbody>
      {rows.length === 0 ? <tr><td colSpan={7} className="hint">No teams published yet.</td></tr> : rows.map((r) => <tr key={r.name}><td>{r.name}</td><td className="num">{r.p}</td><td className="num">{r.w}</td><td className="num">{r.l}</td><td className="num">{r.dr}</td><td className="num">{r.pts}</td><td className="num">{s6(r.nrr)}</td></tr>)}
    </tbody></table>
    <div className="card-title" style={{ marginTop: 18 }}>Completed matches</div>
    {(snap.matches ?? []).filter((m) => m.status === "completed").length === 0 ? <p className="hint">No completed matches yet.</p> : <div className="stack" style={{ gap: 6, marginTop: 8 }}>
      {(snap.matches ?? []).filter((m) => m.status === "completed").map((m) => { const s = replayMatchEvents(m.config, m.events); return <div className="list-row" key={m.id}><div className="row-main"><div className="row-title">{m.config.title}</div><div className="row-sub">{m.config.date}</div></div><span className="hint num">{m.config.teamA.name} {s.innings[0].runs}/{s.innings[0].wickets} · {m.config.teamB.name} {s.innings[1].runs}/{s.innings[1].wickets}</span></div>; })}
    </div>}
  </Shell>;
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
      <div className="obs-meta">{Math.floor(inn.legalBalls / 6)}.{inn.legalBalls % 6} ov · RR {inn.legalBalls ? ((inn.runs / inn.legalBalls) * 6).toFixed(2) : "0.00"}{state.target ? ` · Target ${state.target} · Need ${targetInfo(state, cfg).runsNeeded} off ${targetInfo(state, cfg).ballsLeft} · RRR ${targetInfo(state, cfg).rrr}` : ""}</div>
      <div className="obs-meta">{inn.striker} {inn.batters.find((b) => b.name === inn.striker)?.runs ?? 0}* · {inn.bowler} {inn.bowlers.find((b) => b.name === inn.bowler)?.wickets ?? 0}/{inn.bowlers.find((b) => b.name === inn.bowler)?.runs ?? 0}</div>
      <div className="obs-ticker">{inn.recentBalls.slice(-12).map((b) => <span key={b.seq}>{b.wicket ? "W" : b.runs}</span>)}</div>
      {banner && <div className={`obs-banner ${banner === "SIX!" ? "six" : banner === "WICKET!" ? "wicket" : ""}`}>{banner}</div>}
      <div className="obs-themes"><a href={`#/overlay/${match.id}?theme=lime`}>lime</a><a href={`#/overlay/${match.id}?theme=red`}>red</a><a href={`#/overlay/${match.id}?theme=cyan`}>cyan</a></div>
    </div>
  );
}
