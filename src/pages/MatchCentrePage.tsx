import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, FileText, Image as ImageIcon, Share2, Sparkles, Tv, UserRoundCheck } from "lucide-react";
import { CoinToss3D } from "@/components/CoinToss3D";
import { ShareCardModal } from "@/components/ShareCardModal";
import { motmCard, scorecardCard, whatsappShareUrl } from "@/lib/shareCards";
import { copyText, shareLink } from "@/lib/sharing";
import { matchHighlights } from "@/domain/insights";
import { GULLY_PRESETS } from "@/domain/matchRules";
import { superOverFinalResult } from "@/domain/superOver";
import { matchAwards } from "@/domain/matchAwards";
import { publishMatchToPassports } from "@/domain/publish";
import { matchSummary } from "@/lib/ai";
import { store, useRunovaData, userStore } from "@/data/store";
import { postStore } from "@/data/posts";
import { overSummaries, replayMatchEvents } from "@/domain/scoringEngine";
import { navigate } from "@/router";
import type { MatchPerformance, MatchResult } from "@/types";

interface Props { matchId: string }

const TABS = ["Overview", "Scorecard", "Commentary", "Wagon Wheel", "Run Rate", "Fall of Wickets", "Partnerships", "Squad", "MVP", "Awards", "TrustScore", "Highlights", "AI Report", "AI Highlights", "Over by Over"];
const overOf = (balls: { seq: number; legal: boolean }[], seq: number) => {
  let legal = 0;
  for (const b of balls) { if (b.seq === seq) return `${Math.floor(legal / 6)}.${legal % 6}`; if (b.legal) legal += 1; }
  return "—";
};
const rate = (runs: number, balls: number) => balls ? ((runs / balls) * 6).toFixed(2) : "0.00";

export function MatchCentrePage({ matchId }: Props) {
  const data = useRunovaData();
  const match = data.matches.find((m) => m.id === matchId);
  const [tab, setTab] = useState(0);
  const [published, setPublished] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [summary, setSummary] = useState<{ text: string; source: string } | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [shareNotice, setShareNotice] = useState("");
  const [tossOpen, setTossOpen] = useState(false);
  const [tossResult, setTossResult] = useState<"Heads" | "Tails" | null>(null);
  const [correctionSeq, setCorrectionSeq] = useState("");
  const [correctionRuns, setCorrectionRuns] = useState(0);
  const state = useMemo(() => match ? replayMatchEvents(match.config, match.events) : null, [match]);

  useEffect(() => {
    if (!shareNotice) return;
    const timer = window.setTimeout(() => setShareNotice(""), 2600);
    return () => window.clearTimeout(timer);
  }, [shareNotice]);

  useEffect(() => {
    if (!match || match.status !== "completed") return;
    if (data.performances.some((p) => p.matchTitle === match.config.title)) return;
    publishMatchToPassports(match, data);
  }, [match?.id, match?.status, data.performances.length]);

  if (!match || !state) return <div className="card card-pad empty"><h3>Match not found</h3><button className="btn btn-ghost" onClick={() => navigate("/")}>Home</button></div>;

  const cfg = match.config;
  const copyright = (side: number) => side === 1 ? cfg.teamA.name : cfg.teamB.name;

  const exportCsv = () => {
    const lines = ["Innings,Player,Runs,Balls,4s,6s,Status"];
    [1, 2].forEach((n) => state.innings[n - 1].batters.forEach((b) => lines.push([n, b.name, b.runs, b.balls, b.fours, b.sixes, b.out ? b.dismissal : "not out"].join(","))));
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${cfg.title.replace(/\s+/g, "-")}-scorecard.csv`; a.click(); URL.revokeObjectURL(url);
  };

  const publish = () => {
    const result: MatchResult = state.result?.includes("tied") ? "Tied" : state.result?.includes(cfg.teamA.name) ? "Won" : "Lost";
    const resolvePlayer = (name: string, playerId?: string): string => {
      const existing = data.players.find((p) => p.id === playerId || p.name === name);
      if (existing) return existing.id;
      const unclaimed = /\(unregistered\)/i.test(name);
      const clean = name.replace(/\s*\(unregistered\)\s*/i, "").trim() || name;
      return store.addPlayer({ name: clean, role: "Batter", battingStyle: "Right-hand bat", bowlingStyle: "None", unclaimed }).id;
    };
    const records: MatchPerformance[] = [];
    [1, 2].forEach((n) => {
      const inn = state.innings[n - 1];
      const teamName = copyright(n);
      const opponent = n === 1 ? cfg.teamB.name : cfg.teamA.name;
      inn.batters.forEach((b) => {
        if (b.balls > 0 || b.runs > 0) records.push({
          id: crypto.randomUUID(), playerId: resolvePlayer(b.name, b.playerId), matchTitle: cfg.title, date: cfg.date, format: cfg.format,
          team: teamName, opponent, result: result === "Tied" ? "Tied" : "No result",
          batting: { runs: b.runs, balls: b.balls, fours: b.fours, sixes: b.sixes, notOut: !b.out },
        });
      });
      inn.bowlers.forEach((b) => {
        if (b.balls > 0) records.push({
          id: crypto.randomUUID(), playerId: resolvePlayer(b.name, b.playerId), matchTitle: cfg.title, date: cfg.date, format: cfg.format,
          team: opponent, opponent: teamName, result: "No result",
          bowling: { balls: b.balls, runsConceded: b.runs, wickets: b.wickets },
        });
      });
    });
    records.forEach((r) => { if (r.playerId) store.addPerformance(r); });
    setPublished(true);
  };

  const runRateSeries = [1, 2].map((n) => {
    const inn = state.innings[n - 1];
    return inn.allBalls.filter((b) => b.legal).map((b, i) => {
      const runs = inn.allBalls.slice(0, inn.allBalls.indexOf(b) + 1).reduce((s, x) => s + x.runs, 0);
      return { x: i + 1, y: Number(rate(runs, i + 1)) };
    });
  });

  return (
    <>
      <button className="back-link" onClick={() => navigate(`/matches/${match.id}/score`)}><ArrowLeft size={14} /> Live scorer</button>
      <div className="page-head">
        <div>
          <div className="eyebrow">Match centre · Passport</div>
          <h1 className="page-title">{cfg.title}</h1>
          <p className="page-sub">{cfg.format} · {cfg.overs} overs · {cfg.venue} · {state.result ?? "In progress"}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-ghost" onClick={exportCsv}><Download size={15} /> CSV</button>
          <button className="btn btn-ghost" onClick={() => navigate(`/report/${match.id}`)}><FileText size={15} /> PDF report</button>
          <button className="btn btn-ghost" onClick={() => setTossOpen(true)}>🪙 Virtual toss</button>
          <button className="btn btn-ghost" onClick={() => navigate(`/overlay/${match.id}`)}><Tv size={15} /> Overlay</button>
          <button className="btn btn-ghost" onClick={() => setShareOpen(true)}><ImageIcon size={15} /> Share cards</button>
          <button className="btn btn-ghost" onClick={() => { void navigator.clipboard?.writeText(window.location.href); }}><Share2 size={15} /> Copy link</button>
          <button className="btn btn-primary" onClick={publish} disabled={published}><UserRoundCheck size={15} /> {published ? "Published to passports" : "Publish to passports"}</button>
        </div>
      </div>

      {(cfg.houseRules || cfg.presetId || cfg.commonPlayer || cfg.lastManStanding || cfg.superOver || cfg.venueKind) && <div className="card card-pad" style={{ marginBottom: 18 }}>
        <div className="card-head"><h3 className="card-title">Ground rules</h3><span className="badge">Match + tournament</span></div>
        <div className="chip-row">
          {cfg.presetId && <span className="chip">Mode: {GULLY_PRESETS.find((p) => p.id === cfg.presetId)?.label ?? cfg.presetId}</span>}
          {cfg.ballType && <span className="chip">{cfg.ballType}</span>}
          {cfg.venueKind && <span className="chip">{cfg.venueKind}</span>}
          {cfg.commonPlayer && <span className="chip">Common player</span>}
          {cfg.lastManStanding && <span className="chip">Last Man Standing</span>}
          {cfg.superOver && <span className="chip">Super Over on tie</span>}
          <span className="chip">Free hit after no-ball · always on</span>
          {cfg.maxOversPerBowler > 0 && <span className="chip">{cfg.maxOversPerBowler} overs/bowler</span>}
          {cfg.powerplayOvers > 0 && <span className="chip">{cfg.powerplayOvers}-over powerplay</span>}
        </div>
        {cfg.houseRules && <p className="hint" style={{ marginTop: 8 }}>{cfg.houseRules}</p>}
      </div>}

      {(() => {
        const parent = match.parentMatchId ? data.matches.find((m) => m.id === match.parentMatchId) : null;
        const superKids = data.matches.filter((m) => m.parentMatchId === match.id);
        if (!parent && superKids.length === 0) return null;
        return <div className="card card-pad" style={{ marginBottom: 18 }}>
          <div className="card-head"><h3 className="card-title">Linked match</h3><span className="badge badge-lime">Super Over</span></div>
          {parent && <p className="hint">This is the Super Over of <b>{parent.config.title}</b>. <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/matches/${parent.id}`)}>Open original match</button></p>}
          {superKids.map((kid) => {
            const s = replayMatchEvents(kid.config, kid.events);
            return <div className="list-row" key={kid.id}>
              <div className="row-main"><div className="row-title">{kid.config.title}</div><div className="hint">{kid.status === "completed" ? superOverFinalResult(cfg, s) : "Super Over in progress"}</div></div>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/matches/${kid.id}/score`)}>Open Super Over</button>
            </div>;
          })}
        </div>;
      })()}

      {!match.createdBy && <div className="card card-pad" style={{ marginBottom: 18 }}>
        <div className="card-head"><h3 className="card-title">Guest match</h3><span className="badge">Not claimed</span></div>
        <p className="hint">This match was scored without an account. {userStore.get() ? "Claim it to save it to your profile and publish performances." : "Sign in and it will be claimed and merged automatically — nothing is lost."}</p>
        <button className="btn btn-primary btn-sm" style={{ marginTop: 8 }} onClick={() => {
          const viewer = userStore.get();
          if (viewer) { store.claimMatch(match.id, viewer.id); }
          else navigate("/auth");
        }}>{userStore.get() ? "Claim this match" : "Sign in to claim"}</button>
      </div>}

      {match.summary && <div className="card card-pad" style={{ marginBottom: 18 }}>
        <div className="card-head"><h3 className="card-title">Match summary</h3><span className="badge badge-lime">AI + grounded</span></div>
        <p className="hint" style={{ fontSize: 13, whiteSpace: "pre-line" }}>{match.summary}</p>
        <div className="chip-row" style={{ marginTop: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => void copyText(`${cfg.title}: ${match.summary}`).then(setShareNotice)}>Copy summary</button>
          <button className="btn btn-ghost btn-sm" onClick={() => window.open(whatsappShareUrl(`${cfg.title}: ${match.summary}`), "_blank", "noopener")}>WhatsApp</button>
          <button className="btn btn-ghost btn-sm" onClick={() => void shareLink({
            title: cfg.title, text: `${cfg.title}: ${match.summary}`,
            url: `${window.location.origin}${window.location.pathname}#/p/match/${match.id}`,
          }).then(setShareNotice)}>Share / Instagram</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setShareOpen(true)}>Scorecard image</button>
          {shareNotice && <span className="share-notice">{shareNotice}</span>}
        </div>
      </div>}

      <div className="stat-tiles" style={{ marginBottom: 18 }}>
        {(["A", "B"] as const).map((side, i) => {
          const inn = state.innings[i];
          return <div className="stat-tile" key={side}><div className="stat-label">{i === 0 ? copyright(1) : copyright(2)}</div><div className="stat-value num">{inn.runs}/{inn.wickets}</div><div className="hint">{Math.floor(inn.legalBalls / 6)}.{inn.legalBalls % 6} ov · RR {rate(inn.runs, inn.legalBalls)}</div></div>;
        })}
        <div className="stat-tile"><div className="stat-label">Target</div><div className="stat-value num">{state.target ?? "—"}</div></div>
        <div className="stat-tile"><div className="stat-label">Result</div><div className="row-title">{state.result ?? "Live"}</div></div>
      </div>

      <div className="tabbar">{TABS.map((t, i) => <button key={t} className={tab === i ? "active" : ""} onClick={() => setTab(i)}>{t}</button>)}</div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        {tab === 0 && (
          <div className="grid-2">
            <div><div className="card-title">Match details</div>
              <table><tbody>
                <tr><td>Toss</td><td>{copyright(state.firstBatting === "A" ? 1 : 2)} won the toss and chose to {cfg.tossDecision}</td></tr>
                <tr><td>Venue</td><td>{cfg.venue}, {cfg.region}</td></tr>
                <tr><td>Ball type</td><td>{cfg.ballType}</td></tr>
                <tr><td>Format</td><td>{cfg.format} · {cfg.overs} overs</td></tr>
                <tr><td>Powerplay</td><td>{cfg.powerplayOvers} overs</td></tr>
                <tr><td>Bowler quota</td><td>{cfg.maxOversPerBowler} overs each</td></tr>
                {cfg.tournamentName && <tr><td>Tournament</td><td>{cfg.tournamentName}</td></tr>}
              </tbody></table>
            </div>
            <div><div className="card-title">Player of the Match — impact based</div>
              {matchAwards(state, cfg, data.matches).playerOfMatch ? (() => { const pom = matchAwards(state, cfg, data.matches).playerOfMatch!; return <div className="card-pad" style={{ background: "rgba(199,240,0,0.1)", border: "1px solid rgba(199,240,0,0.35)", borderRadius: 12, boxShadow: "none" }}><div className="row-title">{pom.name}</div><div className="hint num">{pom.title} · impact {pom.score.toFixed(1)}</div><div className="hint">{pom.detail}</div></div>; })() : <p className="hint">No performances recorded yet.</p>}
              <div className="card-title" style={{ marginTop: 16 }}>Key performances</div>
              {[...state.innings[0].batters, ...state.innings[1].batters].filter((b) => b.runs >= 20).slice(0, 5).map((b) => <div className="list-row" key={b.name}><div className="row-main"><div className="row-title">{b.name}</div><div className="row-sub">{b.runs} off {b.balls}</div></div></div>)}
              {[...state.innings[0].bowlers, ...state.innings[1].bowlers].filter((b) => b.wickets >= 2).slice(0, 5).map((b) => <div className="list-row" key={b.name}><div className="row-main"><div className="row-title">{b.name}</div><div className="row-sub">{b.wickets}/{b.runs}</div></div></div>)}
            </div>
          </div>
        )}

        {tab === 1 && (
          <div className="grid-2">
            {[1, 2].map((n) => {
              const inn = state.innings[n - 1];
              return (
                <div key={n}>
                  <div className="card-title">{copyright(n as 1 | 2)} — {inn.runs}/{inn.wickets} ({Math.floor(inn.legalBalls / 6)}.{inn.legalBalls % 6} ov)</div>
                  <table className="score-table" style={{ marginBottom: 18 }}>
                    <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th><th>Dismissal</th></tr></thead>
                    <tbody>{inn.batters.map((b) => { const fielder = inn.allBalls.find((x) => x.batter === b.name && x.wicket)?.fielder; return <tr key={b.name}><td>{b.name}</td><td className="num">{b.runs}</td><td className="num">{b.balls}</td><td className="num">{b.fours}</td><td className="num">{b.sixes}</td><td className="num">{rate(b.runs, b.balls)}</td><td>{b.out ? `${b.dismissal}${fielder ? ` (${fielder})` : ""}` : b.retiredHurt ? "retired hurt" : "not out"}</td></tr>; })}</tbody>
                  </table>
                  <div className="card-title">Bowling</div>
                  <table className="score-table">
                    <thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th><th>Econ</th><th>M</th><th>Dots</th><th>Wd</th><th>NB</th></tr></thead>
                    <tbody>{inn.bowlers.map((b) => <tr key={b.name}><td>{b.name}</td><td className="num">{(b.balls / 6).toFixed(1)}</td><td className="num">{b.runs}</td><td className="num">{b.wickets}</td><td className="num">{rate(b.runs, b.balls)}</td><td className="num">{b.maidens}</td><td className="num">{b.dots}</td><td className="num">{b.wides}</td><td className="num">{b.noBalls}</td></tr>)}</tbody>
                  </table>
                  <p className="hint" style={{ marginTop: 8 }}>Extras {inn.extras.wides + inn.extras.noBalls + inn.extras.byes + inn.extras.legByes + inn.extras.penalty}: wd {inn.extras.wides}, nb {inn.extras.noBalls}, b {inn.extras.byes}, lb {inn.extras.legByes}, p {inn.extras.penalty}</p>
                  <div className="grid-2" style={{ marginTop: 14 }}>
                    <div><div className="stat-label">Fall of wickets</div><p className="hint">{inn.fallOfWickets.length ? inn.fallOfWickets.map((f) => `${f.wicket}/${f.runs} ${f.batter} (${f.over})`).join(" · ") : "None yet"}</p></div>
                    <div><div className="stat-label">Partnerships</div><p className="hint">{inn.partnerships.length ? inn.partnerships.map((p) => `${p.runs} (${p.balls}) ${p.batters}`).join(" · ") : "No completed partnerships"} · Current {inn.currentPartnership.runs} ({inn.currentPartnership.balls})</p></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 2 && (
          <div>{[1, 2].map((n) => <div key={n} style={{ marginBottom: 18 }}>
            <div className="card-title">{copyright(n as 1 | 2)} innings</div>
            {state.innings[n - 1].allBalls.length === 0 ? <p className="hint">No commentary yet.</p> : state.innings[n - 1].allBalls.map((b) => <div className="list-row" key={b.seq}><span className="badge num">{b.legal ? overOf(state.innings[n - 1].allBalls, b.seq) : "IL"}</span><div className="row-main"><div className="row-title">{b.commentary}</div><div className="row-sub">{b.label}{b.shot ? ` · ${b.shot.type}` : ""}</div></div><span className="badge num">{b.runs}</span></div>)}
          </div>)}</div>
        )}

        {tab === 3 && (
          <div className="grid-2">
            {[1, 2].map((n) => <div key={n}>
              <div className="card-title">{copyright(n as 1 | 2)} — {state.innings[n - 1].shots.length} shots</div>
              <svg viewBox="0 0 260 260" style={{ width: 260, maxWidth: "100%" }}>
                <circle cx="130" cy="130" r="110" fill="rgba(148,163,184,0.06)" stroke="var(--border)" />
                {state.innings[n - 1].shots.map((s, i) => {
                  const rad = s.angle * Math.PI / 180;
                  const r = s.depth === "deep" ? 106 : s.depth === "mid" ? 72 : 38;
                  return <line key={i} x1="130" y1="130" x2={130 + Math.cos(rad) * r} y2={130 + Math.sin(rad) * r} stroke={s.runs === 6 ? "#c7f000" : s.runs === 4 ? "#38bdf8" : "#f59e0b"} strokeWidth={s.runs >= 4 ? 3 : 2}><title>{s.type} · {s.runs} runs</title></line>;
                })}
                <circle cx="130" cy="130" r="5" fill="var(--lime)" />
              </svg>
            </div>)}
          </div>
        )}

        {tab === 4 && <LineChart series={runRateSeries} labels={[copyright(1), copyright(2)]} title="Run rate over innings" />}
        {tab === 5 && <div className="grid-2">{[1, 2].map((n) => <div key={n}><div className="card-title">{copyright(n as 1 | 2)}</div>{state.innings[n - 1].fallOfWickets.length === 0 ? <p className="hint">No wickets yet.</p> : state.innings[n - 1].fallOfWickets.map((f) => <div className="list-row" key={f.wicket}><span className="badge num">W{f.wicket}</span><div className="row-main"><div className="row-title">{f.batter}</div><div className="row-sub">{f.over} ov</div></div><span className="num">{f.runs}</span></div>)}</div>)}</div>}
        {tab === 6 && <div className="grid-2">{[1, 2].map((n) => <div key={n}><div className="card-title">{copyright(n as 1 | 2)} partnerships</div>{state.innings[n - 1].partnerships.length === 0 ? <p className="hint">No completed partnerships yet.</p> : state.innings[n - 1].partnerships.map((p, i) => <div className="list-row" key={i}><div className="row-main"><div className="row-title num">{p.runs} runs ({p.balls})</div><div className="row-sub">{p.batters}</div></div></div>)}<div className="list-row"><div className="row-main"><div className="row-title num">Current: {state.innings[n - 1].currentPartnership.runs} ({state.innings[n - 1].currentPartnership.balls})</div></div></div></div>)}</div>}
        {tab === 14 && <div className="grid-2">{[1, 2].map((n) => {
          const inn = state.innings[n - 1];
          const rows = overSummaries(inn);
          return <div key={n}>
            <div className="card-title">{copyright(n as 1 | 2)} · over by over</div>
            {rows.length === 0 ? <p className="hint">No overs bowled yet.</p> : <table style={{ marginTop: 8 }}><thead><tr><th>Over</th><th>Bowler</th><th>Runs</th><th>Wkts</th><th>Dots</th><th>4/6</th></tr></thead><tbody>{rows.map((r) => <tr key={r.over}><td className="num">{r.over}</td><td>{r.bowler}</td><td className="num">{r.runs}</td><td className="num">{r.wickets}</td><td className="num">{r.dots}</td><td className="num">{r.boundaries}</td></tr>)}</tbody></table>}
          </div>;
        })}</div>}
        {tab === 11 && (
          <div>
            <div className="card-title">Key moments — parsed from event history</div>
            <ul className="report-list">{matchHighlights(state, cfg).length ? matchHighlights(state, cfg).map((h, i) => <li key={i}>{h}</li>) : <li>No key moments recorded yet.</li>}</ul>
          </div>
        )}
        {tab === 12 && (
          <div className="stack">
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button className="btn btn-primary" disabled={summaryLoading} onClick={() => {
                setSummaryLoading(true);
                void matchSummary(state, cfg).then((s) => setSummary(s)).finally(() => setSummaryLoading(false));
              }}>{summaryLoading ? "Generating…" : "Generate match report"}</button>
              <span className="hint">Grounded in recorded scorecards only. Gemini is configured on the server and applied automatically.</span>
            </div>
            {summary && <div className="card-pad" style={{ border: "1px solid var(--border)", borderRadius: 12, boxShadow: "none" }}>
              <div className="row-sub">{summary.source === "gemini" ? "Gemini · verified figures only" : "Deterministic · verified figures only"}</div>
              <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.75, fontSize: 14 }}>{summary.text}</p>
            </div>}
          </div>
        )}
        {tab === 13 && <div className="stack">
          <div className="card-title"><Sparkles size={14} style={{ verticalAlign: -3 }} /> AI highlight moments — from recorded events</div>
          <p className="hint">Moments are detected from the ball-by-ball log. This prepares timestamped clips for your recording studio; automatic video cutting needs an external media pipeline and is not performed here.</p>
          {match.events.filter((e) => e.kind === "DELIVERY").filter((e) => e.kind === "DELIVERY" && (e.runs >= 4 || e.wicket)).map((e) => (
            <div className="list-row" key={e.id}>
              <span className="badge badge-lime">{e.kind === "DELIVERY" && e.wicket ? "WICKET" : e.runs === 6 ? "SIX" : "FOUR"}</span>
              <div className="row-main"><div className="row-title">#{e.seq} · {e.runs} run{e.runs === 1 ? "" : "s"}{e.kind === "DELIVERY" && e.wicket ? ` · ${e.wicket.type}` : ""}</div><div className="row-sub">{e.kind === "DELIVERY" && e.shot ? e.shot.type : "Delivery"}</div></div>
              <button className="btn btn-ghost btn-sm" onClick={() => {
                const u = userStore.get();
                if (!u) return;
                postStore.create({ authorId: u.id, authorName: u.name, type: "highlight", visibility: "public", body: `${cfg.title}: ${e.kind === "DELIVERY" && e.wicket ? "wicket" : e.runs === 6 ? "six" : "four"} at ball #${e.seq}`, meta: { videoUrl: "", timestamp: `Ball ${e.seq}`, matchId: match.id } });
              }}>Save highlight</button>
            </div>
          ))}
          {match.events.filter((e) => e.kind === "DELIVERY").length === 0 && <p className="hint">No deliveries recorded yet.</p>}
        </div>}
        {tab === 7 && <div className="stack">
          <div className="card-head"><h3 className="card-title">Squad — {cfg.teamA.name}</h3></div>
          <div className="grid-2">
            <div><div className="stat-label">Playing XI</div>{state.innings[0].batters.map((b) => <div className="list-row" key={b.name}><span className="avatar">{b.name.slice(0, 1)}</span><div className="row-main"><div className="row-title">{b.name} {b.order === 1 && <span className="badge">C</span>}</div><div className="row-sub num">{b.runs} ({b.balls}) · {b.out ? b.dismissal : "not out"}</div></div></div>)}</div>
            <div><div className="stat-label">Rest of the team</div>{cfg.teamA.players.filter((p) => !state.innings[0].batters.some((b) => b.name === p.name)).length === 0 ? <p className="hint">No reserve players in this squad.</p> : cfg.teamA.players.filter((p) => !state.innings[0].batters.some((b) => b.name === p.name)).map((p) => <div className="list-row" key={p.name}><span className="avatar">{p.name.slice(0, 1)}</span><div className="row-main"><div className="row-title">{p.name} {p.substitute && <span className="badge">SUB</span>}</div><div className="row-sub">Did not bat</div></div></div>)}</div>
          </div>
          <div className="card-head"><h3 className="card-title">Squad — {cfg.teamB.name}</h3></div>
          <div className="grid-2">
            <div><div className="stat-label">Playing XI</div>{state.innings[1].batters.map((b) => <div className="list-row" key={b.name}><span className="avatar">{b.name.slice(0, 1)}</span><div className="row-main"><div className="row-title">{b.name}</div><div className="row-sub num">{b.runs} ({b.balls}) · {b.out ? b.dismissal : "not out"}</div></div></div>)}</div>
            <div><div className="stat-label">Rest of the team</div>{cfg.teamB.players.filter((p) => !state.innings[1].batters.some((b) => b.name === p.name)).length === 0 ? <p className="hint">No reserve players in this squad.</p> : cfg.teamB.players.filter((p) => !state.innings[1].batters.some((b) => b.name === p.name)).map((p) => <div className="list-row" key={p.name}><span className="avatar">{p.name.slice(0, 1)}</span><div className="row-main"><div className="row-title">{p.name} {p.substitute && <span className="badge">SUB</span>}</div><div className="row-sub">Did not bat</div></div></div>)}</div>
          </div>
        </div>}
        {tab === 8 && <div>
          <div className="card-head"><h3 className="card-title">MVP ranking — this match</h3><span className="badge">Impact based</span></div>
          {matchAwards(state, cfg, data.matches).ranking.length === 0 ? <p className="hint">No player contributions recorded yet.</p> : <table><thead><tr><th>#</th><th>Player</th><th>Contribution</th><th>Impact score</th></tr></thead><tbody>{matchAwards(state, cfg, data.matches).ranking.map((r, i) => <tr key={r.name}><td className="num">{i + 1}</td><td>{r.name}</td><td className="hint">{r.detail}</td><td className="num">{r.score.toFixed(1)}</td></tr>)}</tbody></table>}
        </div>}
        {tab === 9 && <div className="stack">
          {(() => { const a = matchAwards(state, cfg, data.matches); return <>
            <div className="grid-3">
              {[a.playerOfMatch, a.fighter].filter(Boolean).map((award, i) => <div className={`award-card ${i === 1 ? "teal" : ""}`} key={award!.title}><div className="award-title">{award!.title}</div><div className="award-num">{award!.name}</div><div className="hint" style={{ color: "rgba(255,255,255,.8)" }}>{award!.detail}</div></div>)}
              <div className="award-card gold"><div className="award-title">Star Heroes</div>{a.starHeroes.map((h) => <div className="hint" style={{ color: "rgba(255,255,255,.85)" }} key={h.name}>{h.name} · {h.detail}</div>)}</div>
            </div>
            <div className="chip-row">{["pom", "fighter", "bowler", "batter"].map((k) => <button key={k} className="chip" onClick={() => navigate(`/certificate/${match.id}/${k}`)}>Certificate · {k === "pom" ? "Player of Match" : k === "fighter" ? "Fighter" : k === "bowler" ? "Best Bowler" : "Best Batter"}</button>)}</div>
            <div><div className="card-title">Badges unlocked in this match</div>{a.unlockedBadges.length === 0 ? <p className="hint">No badges unlocked yet.</p> : a.unlockedBadges.map((b) => <span key={b.name + b.badge} className="badge badge-lime" style={{ marginRight: 6 }}>★ {b.name} · {b.badge}</span>)}</div>
          </>; })()}
        </div>}
        {tab === 10 && (
          <div>
            <div className="inline-panel" style={{ marginBottom: 14 }}>
              <div className="card-title">Live match edit — audited correction</div>
              <p className="hint">Correct any recorded delivery while the match is in progress. The original event stays in the audit trail.</p>
              <div className="form-grid">
                <div className="field"><label>Delivery number</label><input className="input" type="number" min={1} value={correctionSeq} onChange={(e) => setCorrectionSeq(e.target.value)} placeholder="e.g. 7" /></div>
                <div className="field"><label>Corrected runs</label><select className="select" value={correctionRuns} onChange={(e) => setCorrectionRuns(Number(e.target.value))}>{[0, 1, 2, 3, 4, 5, 6].map((r) => <option key={r}>{r}</option>)}</select></div>
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => {
                const target = match.events.find((e) => e.kind === "DELIVERY" && e.seq === Number(correctionSeq));
                if (!target || target.kind !== "DELIVERY") return;
                store.appendEvent(match.id, {
                  kind: "CORRECTION", id: crypto.randomUUID(), seq: match.events.length + 1,
                  targetSeq: target.seq, at: new Date().toISOString(),
                  payload: { runs: correctionRuns, extras: target.extras, wicket: target.wicket, shot: target.shot, commentary: target.commentary },
                });
                setCorrectionSeq("");
              }}>Save correction</button>
            </div>
            <p className="hint" style={{ marginBottom: 12 }}>Every change is an append-only event. Undo and correction events are recorded, never deleted.</p>
            {match.events.length === 0 ? <p className="hint">No events recorded yet.</p> : [...match.events].reverse().map((e) => <div className="list-row" key={e.id}><span className="badge badge-navy">#{e.seq}</span><div className="row-main"><div className="row-title">{e.kind}</div><div className="row-sub">{e.kind === "DELIVERY" ? `${e.runs} runs · ${Object.values(e.extras).reduce((a, b) => a + b, 0)} extras${e.wicket ? ` · ${e.wicket.type}` : ""}` : e.kind === "UNDO" ? `Reversed delivery #${e.targetSeq}` : e.kind === "CORRECTION" ? `Corrected delivery #${e.targetSeq} to ${e.payload.runs} runs` : "Innings / match event"}</div></div><span className="hint num">{new Date(e.at).toLocaleTimeString()}</span></div>)}
          </div>
        )}
      </div>
      {tossOpen && <div className="modal-backdrop" onClick={() => setTossOpen(false)}>
        <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
          <div className="card-head"><h3 className="card-title">🪙 Virtual toss</h3><button className="btn btn-ghost btn-sm" onClick={() => setTossOpen(false)}>Close</button></div>
          <CoinToss3D teamA={cfg.teamA.name} teamB={cfg.teamB.name} onResult={setTossResult} />
          {tossResult && <p className="hint" style={{ marginTop: 10 }}>Result: <b>{tossResult}</b>. Toss recorded at match creation: {state.firstBatting === "A" ? cfg.teamA.name : cfg.teamB.name} chose to {cfg.tossDecision}.</p>}
        </div>
      </div>}
      {shareOpen && (
        <ShareCardModal
          title="Share this match"
          shareText={`${cfg.title}: ${state.innings[0].runs}/${state.innings[0].wickets} vs ${state.innings[1].runs}/${state.innings[1].wickets} — ${state.result ?? "Live"} on RUNOVA`}
          dataUrls={[
            { label: "Scorecard", dataUrl: scorecardCard(cfg, state) },
            ...(motmCard(cfg, state) ? [{ label: "Player of the Match", dataUrl: motmCard(cfg, state)! }] : []),
          ]}
          onClose={() => setShareOpen(false)}
        />
      )}
    </>
  );
}

function LineChart({ series, labels, title }: { series: { x: number; y: number }[][]; labels: string[]; title: string }) {
  const colors = ["#c7f000", "#38bdf8"];
  const maxX = Math.max(1, ...series.flatMap((s) => s.map((p) => p.x)));
  const maxY = Math.max(10, ...series.flatMap((s) => s.map((p) => Number(p.y) || 0)));
  return (
    <div>
      <div className="card-title">{title}</div>
      <svg viewBox="0 0 600 260" style={{ width: "100%", maxWidth: 700 }}>
        {[0, 1, 2, 3].map((i) => <line key={i} x1="40" y1={20 + i * 70} x2="580" y2={20 + i * 70} stroke="var(--border)" />)}
        {series.map((s, idx) => <polyline key={idx} fill="none" stroke={colors[idx]} strokeWidth="2.5" points={s.map((p) => `${40 + (p.x / maxX) * 540},${250 - ((Number(p.y) || 0) / maxY) * 230}`).join(" ")} />)}
        <text x="40" y="258" fontSize="10" fill="var(--text-muted)">0</text>
        <text x="560" y="258" fontSize="10" fill="var(--text-muted)">{maxX} balls</text>
        <text x="4" y="26" fontSize="10" fill="var(--text-muted)">{maxY.toFixed(0)}</text>
      </svg>
      <div className="wagon-legend">{labels.map((l, i) => <span key={l}><i className="legend-dot" style={{ background: colors[i] }} /> {l}</span>)}</div>
    </div>
  );
}
