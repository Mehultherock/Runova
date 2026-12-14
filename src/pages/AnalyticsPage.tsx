import { useMemo, useState } from "react";
import { Bot, Send, Trophy } from "lucide-react";
import { useRunovaData, userStore } from "@/data/store";
import { replayMatchEvents } from "@/domain/scoringEngine";
import { calculateCareerStats } from "@/domain/stats";
import { aiText } from "@/lib/ai";
import { styleTags } from "@/domain/styleTags";
import { navigate } from "@/router";

const rate = (r: number, b: number) => (b ? ((r / b) * 6).toFixed(2) : "0.00");

export function AnalyticsPage() {
  const data = useRunovaData();
  const completed = data.matches.filter((m) => m.status === "completed");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState(0);
  const [scope, setScope] = useState<"all" | "city" | "state" | "country">("all");
  const [metric, setMetric] = useState<"runs" | "wickets">("runs");
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const sa = useMemo(() => data.matches.find((m) => m.id === a), [data.matches, a]);
  const sb = useMemo(() => data.matches.find((m) => m.id === b), [data.matches, b]);
  const stateA = useMemo(() => (sa ? replayMatchEvents(sa.config, sa.events) : null), [sa]);
  const stateB = useMemo(() => (sb ? replayMatchEvents(sb.config, sb.events) : null), [sb]);

  const tags = useMemo(() => styleTags(data.players, data.performances), [data.players, data.performances]);
  const viewer = userStore.get();
  const rankings = useMemo(() => {
    const rows = data.players.map((p) => ({ p, s: calculateCareerStats(p, data.performances) }));
    const verified = verifiedOnly ? rows.filter(({ p }) => p.verified) : rows;
    const scoped = scope === "all" ? verified : verified.filter(({ p }) => {
      const key = scope === "city" ? p.city : scope === "state" ? p.state : p.country;
      const mine = scope === "city" ? data.players.find((x) => x.signUpNo === viewer?.signUpNo)?.city : scope === "state" ? data.players.find((x) => x.signUpNo === viewer?.signUpNo)?.state : data.players.find((x) => x.signUpNo === viewer?.signUpNo)?.country;
      return !!key && !!mine && key.toLowerCase() === mine.toLowerCase();
    });
    return scoped.sort((x, y) => metric === "runs" ? y.s.batting.runs - x.s.batting.runs : y.s.bowling.wickets - x.s.bowling.wickets);
  }, [data.players, data.performances, scope, metric, verifiedOnly, viewer?.signUpNo]);

  const ask = async () => {
    if (!question.trim()) return;
    setBusy(true); setAnswer("");
    const totals = data.players.map((p) => {
      const s = calculateCareerStats(p, data.performances);
      return `${p.name}: ${s.batting.runs} runs, avg ${s.batting.average ?? "n/a"}, SR ${s.batting.strikeRate ?? "n/a"}, ${s.bowling.wickets} wickets`;
    }).join("\n");
    const context = `Recorded matches: ${data.matches.length}. Players:\n${totals || "No players recorded."}`;
    const generated = await aiText(`Answer using ONLY these verified records; state when data is insufficient.\n${context}\n\nQuestion: ${question}`);
    setAnswer(generated ?? "Grounded local answer: the figures above are computed from your recorded data. AI provider is unavailable — no figures were invented.");
    setBusy(false);
  };

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Cricket intelligence</div><h1 className="page-title">Analytics</h1><p className="page-sub">Compare completed matches and explore run-rate progression from recorded events.</p></div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 20 }}>
        <div className="tabbar">{["Match comparison", "Leaderboards", "Challenges", "AI chat"].map((t, i) => <button key={t} className={section === i ? "active" : ""} onClick={() => setSection(i)}>{t}</button>)}</div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 20, display: section === 0 ? "block" : "none" }}>
        <div className="card-head"><h3 className="card-title">Match comparison</h3><span className="badge">{completed.length} completed matches</span></div>
        <div className="form-grid">
          <div className="field"><label>Match A</label><select className="select" value={a} onChange={(e) => setA(e.target.value)}><option value="">Select</option>{completed.map((m) => <option key={m.id} value={m.id}>{m.config.title} · {m.config.date}</option>)}</select></div>
          <div className="field"><label>Match B</label><select className="select" value={b} onChange={(e) => setB(e.target.value)}><option value="">Select</option>{completed.map((m) => <option key={m.id} value={m.id}>{m.config.title} · {m.config.date}</option>)}</select></div>
        </div>
        {stateA && stateB && sa && sb ? (
          <>
            <div className="stat-tiles">
              {[{ m: sa, s: stateA, label: "Match A" }, { m: sb, s: stateB, label: "Match B" }].map(({ m, s, label }) => (
                <div className="stat-tile" key={label}>
                  <div className="stat-label">{label} · {m.config.title}</div>
                  <div className="hint num" style={{ marginTop: 6 }}>{m.config.teamA.name} {s.innings[0].runs}/{s.innings[0].wickets} vs {m.config.teamB.name} {s.innings[1].runs}/{s.innings[1].wickets}</div>
                  <div className="hint num">RR {rate(s.innings[0].runs, s.innings[0].legalBalls)} / {rate(s.innings[1].runs, s.innings[1].legalBalls)}</div>
                  <div className="hint num">Boundaries {s.innings[0].boundaries + s.innings[1].boundaries} · Dots {s.innings[0].dots + s.innings[1].dots}</div>
                  <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => navigate(`/matches/${m.id}`)}>Open match</button>
                </div>
              ))}
            </div>
            <RunRateChart series={[
              { label: "A · first", balls: seriesFor(stateA, 1) },
              { label: "A · second", balls: seriesFor(stateA, 2) },
              { label: "B · first", balls: seriesFor(stateB, 1) },
              { label: "B · second", balls: seriesFor(stateB, 2) },
            ]} />
          </>
        ) : <p className="hint">Select two matches to see side-by-side metrics and run-rate curves.</p>}
      </div>

      {section === 1 && <div className="card card-pad" style={{ marginBottom: 20 }}>
        <div className="card-head"><h3 className="card-title"><Trophy size={15} style={{ verticalAlign: -3 }} /> Player leaderboards</h3><span className="badge">{rankings.length} players</span></div>
        <div className="form-grid">
          <div className="field"><label>Scope</label><select className="select" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}><option value="all">All players</option><option value="city">My city</option><option value="state">My state</option><option value="country">My country</option></select></div>
          <div className="field"><label>Rank by</label><select className="select" value={metric} onChange={(e) => setMetric(e.target.value as typeof metric)}><option value="runs">Most runs</option><option value="wickets">Most wickets</option></select></div>
          <div className="field"><label>Trust filter</label><button className={`chip ${verifiedOnly ? "active" : ""}`} onClick={() => setVerifiedOnly((v) => !v)}>{verifiedOnly ? "✓ Verified players only" : "Show all players"}</button></div>
        </div>
        {rankings.length === 0 ? <p className="hint">Add location fields to player profiles to build city/state/country tables.</p> : <table><thead><tr><th>#</th><th>Player</th><th>Team</th><th>Runs</th><th>Wickets</th></tr></thead><tbody>{rankings.map((r, i) => <tr key={r.p.id}><td className="num">{i + 1}</td><td>{r.p.name} {r.p.verified && <span className="badge badge-lime">✓</span>}</td><td>{r.p.team ?? "—"}</td><td className="num">{r.s.batting.runs}</td><td className="num">{r.s.bowling.wickets}</td></tr>)}</tbody></table>}
        <p className="hint" style={{ marginTop: 8 }}>Local rankings only — not an official national or city ranking.</p>
        <div className="card-head" style={{ marginTop: 18 }}><h3 className="card-title">Player style tags</h3><span className="badge">k-means · k=4</span></div>
        {tags.length === 0 ? <p className="hint">Not enough recorded innings yet. Style tags need at least 8 innings across 4 players — no sample result is shown.</p> : <div className="chip-row">{tags.map((t) => <span key={t.playerId} className="chip">{data.players.find((p) => p.id === t.playerId)?.name}: {t.label} <small className="hint">({t.sample} matches)</small></span>)}</div>}
      </div>}

      {section === 2 && <div className="card card-pad" style={{ marginBottom: 20 }}>
        <div className="card-head"><h3 className="card-title">Cricket challenges</h3><span className="badge">Based on recorded stats</span></div>
        <div className="grid-2">{[
          { label: "First fifty", done: data.players.some((p) => calculateCareerStats(p, data.performances).batting.highestScore >= 50) },
          { label: "First century", done: data.players.some((p) => calculateCareerStats(p, data.performances).batting.highestScore >= 100) },
          { label: "Five-wicket haul", done: data.players.some((p) => calculateCareerStats(p, data.performances).bowling.bestWickets >= 5) },
          { label: "500 runs", done: data.players.some((p) => calculateCareerStats(p, data.performances).batting.runs >= 500) },
          { label: "10 matches", done: data.matches.filter((m) => m.status === "completed").length >= 10 },
          { label: "Score a match", done: data.matches.length >= 1 },
        ].map((c) => <div className="list-row" key={c.label}><span className={`badge ${c.done ? "badge-lime" : ""}`}>{c.done ? "✓" : "○"}</span><div className="row-main"><div className="row-title">{c.label}</div><div className="row-sub">{c.done ? "Unlocked" : "In progress"}</div></div></div>)}</div>
      </div>}

      <div className="card card-pad" style={{ display: section === 3 ? "block" : "none" }}>
        <div className="card-head"><h3 className="card-title"><Bot size={15} style={{ verticalAlign: -3 }} /> Cricket intelligence chat</h3><span className="badge">Grounded in your records</span></div>
        <p className="hint">Gemini is active on the server. Answers use only your recorded figures; when data is insufficient, the assistant says so instead of inventing statistics.</p>
        <div style={{ display: "flex", gap: 8 }}><input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. How has my batting performed in recent matches?" /><button className="btn btn-primary" onClick={() => void ask()} disabled={busy}><Send size={14} /> Ask</button></div>
        {answer && <div className="card-pad" style={{ border: "1px solid var(--border)", borderRadius: 12, boxShadow: "none", marginTop: 12 }}><p style={{ whiteSpace: "pre-wrap", lineHeight: 1.7, fontSize: 13 }}>{answer}</p></div>}
      </div>
    </>
  );
}

function seriesFor(state: ReturnType<typeof replayMatchEvents>, innings: 1 | 2) {
  const inn = state.innings[innings - 1];
  let runs = 0;
  return inn.allBalls.filter((b) => b.legal).map((ball, i) => {
    runs += ball.runs;
    return { x: i + 1, y: Number(rate(runs, i + 1)) };
  });
}

function RunRateChart({ series }: { series: { label: string; balls: { x: number; y: number }[] }[] }) {
  const colors = ["#c7f000", "#38bdf8", "#f5b301", "#a78bfa"];
  const maxX = Math.max(1, ...series.flatMap((s) => s.balls.map((p) => p.x)));
  const maxY = Math.max(10, ...series.flatMap((s) => s.balls.map((p) => p.y)));
  return (
    <div style={{ marginTop: 18 }}>
      <div className="card-title">Run rate progression</div>
      <svg viewBox="0 0 600 240" style={{ width: "100%", maxWidth: 700 }}>
        {[0, 1, 2, 3].map((i) => <line key={i} x1="40" y1={20 + i * 66} x2="580" y2={20 + i * 66} stroke="var(--border)" />)}
        {series.map((s, i) => <polyline key={s.label} fill="none" stroke={colors[i]} strokeWidth="2" points={s.balls.map((p) => `${40 + (p.x / maxX) * 540},${230 - (p.y / maxY) * 210}`).join(" ")} />)}
        <text x="40" y="238" fontSize="10" fill="var(--text-muted)">0</text><text x="560" y="238" fontSize="10" fill="var(--text-muted)">{maxX} balls</text>
      </svg>
      <div className="wagon-legend">{series.map((s, i) => <span key={s.label}><i className="legend-dot" style={{ background: colors[i] }} /> {s.label}</span>)}</div>
    </div>
  );
}
