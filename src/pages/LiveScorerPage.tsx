import { useEffect, useMemo, useState } from "react";
import { Bell, Mic, RotateCcw, ShieldCheck, Wifi, WifiOff } from "lucide-react";
import { listenOnce, parseVoiceCommand, type VoiceCommand } from "@/lib/voiceScoring";
import { PitchMapPicker } from "@/components/PitchMapPicker";
import { FieldVisualizer } from "@/components/FieldVisualizer";
import type { PitchLocation } from "@/types";
import { BallDot, LiveBadge } from "@/components/Broadcast";
import { enableNotifications, notify } from "@/lib/notifications";
import { ShotWagonWheelPicker } from "@/components/ShotWagonWheelPicker";
import { store, useRunovaData } from "@/data/store";
import { publishMatchToPassports } from "@/domain/publish";
import { DISMISSALS } from "@/domain/matchRules";
import { eligibleBowlers, parScore, replayMatchEvents, winProbability } from "@/domain/scoringEngine";
import { navigate } from "@/router";
import type { DismissalType, Shot } from "@/types";

interface Props { matchId: string }

const runRate = (runs: number, balls: number) => balls > 0 ? ((runs / balls) * 6).toFixed(2) : "0.00";

export function LiveScorerPage({ matchId }: Props) {
  const data = useRunovaData();
  const { matches } = data;
  const match = matches.find((m) => m.id === matchId);
  const [shot, setShot] = useState<Shot | null>(null);
  const [showWicket, setShowWicket] = useState(false);
  const [dismissal, setDismissal] = useState<DismissalType>("bowled");
  const [newBatter, setNewBatter] = useState("");
  const [fielder, setFielder] = useState("");
  const [showCorrection, setShowCorrection] = useState(false);
  const [correctionRuns, setCorrectionRuns] = useState(0);
  const [note, setNote] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  const [nextBowler, setNextBowler] = useState("");
  const [voiceCommand, setVoiceCommand] = useState<VoiceCommand | null>(null);
  const [voiceError, setVoiceError] = useState("");
  const [voiceText, setVoiceText] = useState("");
  const [listening, setListening] = useState(false);
  const [pitch, setPitch] = useState<PitchLocation | null>(null);
  const [awaitingBowler, setAwaitingBowler] = useState(false);
  const [overKey, setOverKey] = useState("");
  const [locked, setLocked] = useState(false);
  const [flash, setFlash] = useState("");

  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  const state = useMemo(() => match ? replayMatchEvents(match.config, match.events) : null, [match]);

  useEffect(() => {
    if (!match || !state?.result || match.status === "completed") return;
    store.appendEvent(match.id, { kind: "MATCH_END", id: crypto.randomUUID(), seq: match.events.length + 1, at: new Date().toISOString() });
    store.setMatchStatus(match.id, "completed");
    const added = publishMatchToPassports(match, data);
    notify("Match result", `${match.config.title}: ${state.result}${added ? ` · ${added} passport records published` : ""}`);
  }, [match?.id, match?.status, state?.result]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!match || match.status !== "live" || showWicket || showCorrection || awaitingBowler || locked) return;
      if (/^[0-6]$/.test(e.key)) { e.preventDefault(); score(Number(e.key)); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });

  useEffect(() => {
    if (!match) return;
    const s = replayMatchEvents(match.config, match.events);
    const active = s.innings[s.activeInnings - 1];
    if (active.legalBalls > 0 && active.legalBalls % 6 === 0) {
      const key = `${s.activeInnings}-${active.legalBalls}`;
      if (key !== overKey) {
        setOverKey(key);
        setAwaitingBowler(true);
        setNextBowler(eligibleBowlers(s, match.config)[0] ?? "");
      }
    } else if (overKey) {
      setOverKey("");
      setAwaitingBowler(false);
    }
  }, [match, overKey]);

  if (!match || !state) {
    return <div className="card card-pad empty"><h3>Match not found</h3><button className="btn btn-ghost" onClick={() => navigate("/")}>Home</button></div>;
  }

  const cfg = match.config;
  const inn = state.innings[state.activeInnings - 1];
  const battingName = state.activeInnings === 1 ? cfg.teamA.name : cfg.teamB.name;
  const bowlingName = state.activeInnings === 1 ? cfg.teamB.name : cfg.teamA.name;
  const lastDelivery = [...match.events].reverse().find((e) => e.kind === "DELIVERY");
  const winPct = winProbability(state, cfg);

  const nextSeq = () => match.events.length + 1;
  const score = (runs: number, extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 }, wicket?: { type: DismissalType; batterName: string; fielder?: string; newBatter?: string }) => {
    // The wicket modal calls score() to confirm the delivery; the scoring pad is
    // already disabled via pointerEvents while the modal is open, so no extra guard here.
    if (match.status !== "live" || awaitingBowler || locked || state.result) return;
    navigator.vibrate?.(12);
    store.appendEvent(match.id, {
      kind: "DELIVERY", id: crypto.randomUUID(), seq: nextSeq(), innings: state.activeInnings as 1 | 2,
      at: new Date().toISOString(), runs, extras, wicket,
      shot: shot ? { ...shot, pitch: pitch ?? undefined } : pitch ? { type: "Pitch location", angle: 0, depth: "mid", pitch } : undefined,
      commentary: note || undefined,
    });
    setFlash(wicket ? "WICKET!" : runs === 4 ? "FOUR!" : runs === 6 ? "SIX!" : "");
    window.setTimeout(() => setFlash(""), 1100);
    if (wicket) notify("Wicket!", `${wicket.batterName} — ${wicket.type} in ${cfg.title}`);
    const batterAfter = striker?.runs ?? 0;
    if (!wicket && batterAfter + runs === 50) notify("Milestone", `${inn.striker} reaches 50 in ${cfg.title}`);
    setShot(null); setNote(""); setShowWicket(false); setPitch(null); setNewBatter("");
  };
  const undo = () => {
    if (!lastDelivery) return;
    store.appendEvent(match.id, { kind: "UNDO", id: crypto.randomUUID(), seq: nextSeq(), targetSeq: lastDelivery.seq, at: new Date().toISOString() });
  };
  const correct = () => {
    if (!lastDelivery || lastDelivery.kind !== "DELIVERY") return;
    store.appendEvent(match.id, {
      kind: "CORRECTION", id: crypto.randomUUID(), seq: nextSeq(), targetSeq: lastDelivery.seq,
      payload: { runs: correctionRuns, extras: lastDelivery.extras, wicket: lastDelivery.wicket, shot: lastDelivery.shot, commentary: lastDelivery.commentary },
      at: new Date().toISOString(),
    });
    setShowCorrection(false); setCorrectionRuns(0);
  };
  const endInnings = () => {
    store.appendEvent(match.id, { kind: "INNINGS_END", id: crypto.randomUUID(), seq: nextSeq(), innings: state.activeInnings as 1 | 2, at: new Date().toISOString() });
  };
  const complete = () => {
    store.appendEvent(match.id, { kind: "MATCH_END", id: crypto.randomUUID(), seq: nextSeq(), at: new Date().toISOString() });
    store.setMatchStatus(match.id, "completed");
    notify("Match result", `${cfg.title}: ${state.result ?? "completed"}`);
  };

  const availableBatters = inn.batters.filter((b) => !b.out && b.name !== inn.striker && b.name !== inn.nonStriker);
  const allOutIndex = state.innings.findIndex((i) => i.batters.length > 0 && i.wickets >= Math.max(1, i.batters.length - 1));
  const allOut = allOutIndex >= 0;
  const striker = inn.batters.find((b) => b.name === inn.striker);
  const nonStriker = inn.batters.find((b) => b.name === inn.nonStriker);
  const bowler = inn.bowlers.find((b) => b.name === inn.bowler);
  const bowlerOptions = eligibleBowlers(state, cfg);
  const overJustCompleted = awaitingBowler && !!lastDelivery && lastDelivery.kind === "DELIVERY" && inn.legalBalls > 0 && inn.legalBalls % 6 === 0;
  const changeBowler = () => {
    if (!nextBowler) return;
    store.appendEvent(match.id, {
      kind: "BOWLER_CHANGE", id: crypto.randomUUID(), seq: nextSeq(),
      innings: state.activeInnings as 1 | 2, bowler: nextBowler, at: new Date().toISOString(),
    });
    setNextBowler("");
    setAwaitingBowler(false);
  };

  return (
    <>
      {flash && <div className={`boundary-banner ${flash === "SIX!" ? "six" : flash === "WICKET!" ? "wicket" : ""}`}>{flash}</div>}
      {allOut && <div className="all-out-banner">
        <span className="badge" style={{ background: "var(--live)", color: "#fff" }}>ALL OUT</span>
        <span>Innings ended — score unchanged at {state.innings[allOutIndex].runs}/{state.innings[allOutIndex].wickets}</span>
        <button className="btn btn-ghost btn-sm" onClick={undo}>Undo last ball</button>
      </div>}
      <div className="page-head">
        <div>
          <div className="eyebrow">QuickScore · live</div>
          <h1 className="page-title">{cfg.title}</h1>
          <p className="page-sub">{cfg.format} · {cfg.overs} overs · {cfg.venue} · {battingName} batting</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span className={`badge ${online ? "badge-lime" : ""}`}>{online ? <><Wifi size={12} /> Online · events saved locally</> : <><WifiOff size={12} /> Offline · queued locally</>}</span>
          <button className="btn btn-ghost" onClick={() => setLocked((v) => !v)}>{locked ? "🔒 Locked" : "🔓 Lock"}</button>
          <button className="btn btn-ghost" onClick={() => { void enableNotifications().then((ok: boolean) => setVoiceError(ok ? "Match notifications enabled." : "Notifications were not permitted.")); }}><Bell size={14} /> Alerts</button>
          <button className="btn btn-ghost" onClick={() => navigate(`/matches/${match.id}`)}>Match centre</button>
        </div>
      </div>

      <section className="scoreboard">
        <div>
          <div className="stat-label">{battingName}</div>
          <div className="score-line"><span className="num">{inn.runs}/{inn.wickets}</span><span className="overs">{Math.floor(inn.legalBalls / 6)}.{inn.legalBalls % 6} ov</span></div>
          <div className="hint">RR {runRate(inn.runs, inn.legalBalls)}{state.target ? ` · Need ${Math.max(0, state.target - inn.runs)} off ${Math.max(0, cfg.overs * 6 - inn.legalBalls)}` : ""}</div>
        </div>
        <div style={{ flex: 1, minWidth: 180 }}>
          <div className="hint">vs {bowlingName}</div>
          {state.target && <div className="score-target">Target {state.target} · Par {parScore(state, cfg)}</div>}
          <div className="prob-bar"><div style={{ width: `${winPct}%` }} /></div>
          <div className="hint">Chance of chasing: <b className="num">{winPct}%</b> {state.freeHit && <span className="badge badge-lime">Free Hit</span>}</div>
        </div>
        <div className="score-status">{state.result ?? (match.status === "live" ? <LiveBadge /> : match.status.toUpperCase())}</div>
      </section>

      <div className="grid-3" style={{ marginTop: 18 }}>
        <div className="card card-pad on-strike-card">
          <div className="stat-label">On strike</div>
          <div className="row-title" style={{ marginTop: 6 }}>{inn.striker || "—"} <span className="badge badge-lime">STRIKER</span></div>
          <div className="hint num">{striker?.runs ?? 0} off {striker?.balls ?? 0} · 4s {striker?.fours ?? 0} · 6s {striker?.sixes ?? 0} · SR {runRate(striker?.runs ?? 0, striker?.balls ?? 0)}</div>
          <div className="stat-label" style={{ marginTop: 12 }}>Non-striker</div>
          <div className="row-title">{inn.nonStriker || "—"}</div>
          <div className="hint num">{nonStriker?.runs ?? 0} off {nonStriker?.balls ?? 0} · SR {runRate(nonStriker?.runs ?? 0, nonStriker?.balls ?? 0)}</div>
        </div>
        <div className="card card-pad">
          <div className="stat-label">Bowling</div>
          <div className="row-title" style={{ marginTop: 6 }}>{inn.bowler || "—"}</div>
          <div className="hint num">{bowler ? `${Math.floor(bowler.balls / 6)}.${bowler.balls % 6} ov · ${bowler.runs} runs · ${bowler.wickets} wickets · econ ${runRate(bowler.runs, bowler.balls)}` : "No bowler selected"}</div>
          <div className="stat-label" style={{ marginTop: 12 }}>Current partnership</div>
          <div className="partner-bar"><div style={{ width: `${Math.min(100, (inn.currentPartnership.runs / 50) * 100)}%` }} /></div>
          <div className="hint num">{inn.currentPartnership.runs} runs ({inn.currentPartnership.balls} balls) · Dots {inn.dots} · Boundaries {inn.boundaries}</div>
          <div className="hint num">{state.target ? `Need ${Math.max(0, state.target - inn.runs)} off ${Math.max(0, cfg.overs * 6 - inn.legalBalls)} · RRR ${runRate(Math.max(0, state.target - inn.runs), Math.max(0, cfg.overs * 6 - inn.legalBalls))}` : `CRR ${runRate(inn.runs, inn.legalBalls)}`}</div>
        </div>
        <div className="card card-pad">
          <div className="stat-label">Recent balls</div>
          <div className="ball-strip">
            {inn.recentBalls.length === 0 ? <span className="hint">No deliveries yet</span> : inn.recentBalls.map((b) => <BallDot key={b.seq} value={b.wicket ? "W" : Object.values(b.extras).some(Boolean) ? "E" : b.runs} />)}
          </div>
          <div className="hint" style={{ marginTop: 10 }}>Extras: {inn.extras.wides + inn.extras.noBalls + inn.extras.byes + inn.extras.legByes + inn.extras.penalty}</div>
          <div className="hint" style={{ marginTop: 4 }}>Wickets: {inn.fallOfWickets.length ? inn.fallOfWickets.map((f) => `${f.batter} ${f.runs}/${f.over}`).join(", ") : "None yet"}</div>
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 18, alignItems: "start" }}>
        <div className="card card-pad">
          <div className="card-head"><h3 className="card-title">Scoring controls</h3><span className="hint">Keys 0–6 work on desktop</span></div>
          <div className="run-pad" style={{ opacity: locked || showWicket ? 0.45 : 1, pointerEvents: locked || showWicket ? "none" : "auto" }}>
            {[0, 1, 2, 3, 4, 5, 6].map((r) => <button key={r} className="run-btn" disabled={awaitingBowler} onClick={() => score(r)}>{r}</button>)}
          </div>
          <div className="control-grid" style={{ opacity: locked || showWicket ? 0.45 : 1, pointerEvents: locked || showWicket ? "none" : "auto" }}>
            <button className="btn btn-ghost" disabled={awaitingBowler} onClick={() => score(0, { wides: 1, noBalls: 0, byes: 0, legByes: 0, penalty: 0 })}>Wide</button>
            <button className="btn btn-ghost" disabled={awaitingBowler} onClick={() => score(0, { wides: 0, noBalls: 1, byes: 0, legByes: 0, penalty: 0 })}>No-ball</button>
            <button className="btn btn-ghost" disabled={awaitingBowler} onClick={() => score(0, { wides: 0, noBalls: 0, byes: 1, legByes: 0, penalty: 0 })}>Bye</button>
            <button className="btn btn-ghost" disabled={awaitingBowler} onClick={() => score(0, { wides: 0, noBalls: 0, byes: 0, legByes: 1, penalty: 0 })}>Leg-bye</button>
            <button className="btn btn-ghost" disabled={awaitingBowler} onClick={() => score(0, { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 5 })}>Penalty +5</button>
            <button className="btn btn-danger" disabled={awaitingBowler} onClick={() => setShowWicket((v) => !v)}>Wicket</button>
            <button className="btn btn-ghost" onClick={undo}><RotateCcw size={14} /> Undo</button>
            <button className="btn btn-ghost" onClick={() => setShowCorrection((v) => !v)}>Correct last ball</button>
          </div>

          <div className="inline-panel">
            <div className="card-title">Voice scoring</div>
            <p className="hint">Say e.g. "four", "wide", "no ball", "wicket caught". Nothing is logged until you confirm.</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <button className="btn btn-ghost btn-sm" disabled={listening} onClick={() => {
                setListening(true); setVoiceError(""); setVoiceCommand(null);
                void listenOnce().then((text) => {
                  const parsed = parseVoiceCommand(text);
                  setVoiceCommand(parsed);
                  if (!parsed) setVoiceError(`Could not parse: "${text}"`);
                }).catch((e: Error) => setVoiceError(e.message)).finally(() => setListening(false));
              }}><Mic size={14} /> {listening ? "Listening…" : "Speak"}</button>
              {voiceCommand && <><span className="badge badge-lime">{voiceCommand.label}</span><button className="btn btn-primary btn-sm" disabled={showWicket || awaitingBowler} onClick={() => {
                if (voiceCommand.wicket) {
                  setDismissal(voiceCommand.wicket);
                  setNewBatter("");
                  setShowWicket(true);
                } else score(voiceCommand.runs, voiceCommand.extras);
                setVoiceCommand(null);
              }}>Confirm</button></>}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              <input className="input" style={{ maxWidth: 260 }} value={voiceText} onChange={(e) => setVoiceText(e.target.value)} placeholder="Or type: four, wide, wicket caught" />
              <button className="btn btn-ghost btn-sm" onClick={() => {
                const parsed = parseVoiceCommand(voiceText);
                setVoiceCommand(parsed);
                setVoiceError(parsed ? "" : `Could not parse: "${voiceText}"`);
              }}>Parse command</button>
            </div>
            {voiceError && <p className="error-text" style={{ marginTop: 8 }}>{voiceError}</p>}
          </div>

          <div className={`inline-panel ${overJustCompleted ? "over-complete" : ""}`}>
            <div className="card-title">{overJustCompleted ? "Over complete — choose the next bowler" : "Change bowler"}</div>
            <p className="hint">Auto-rotation sets a bowler at the end of each over. Override it here; the change is recorded in the match audit trail.</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <select className="select" style={{ maxWidth: 220 }} value={nextBowler} onChange={(e) => setNextBowler(e.target.value)}>
                <option value="">Select bowler…</option>
                {bowlerOptions.map((name) => <option key={name}>{name}</option>)}
              </select>
              <button className="btn btn-primary btn-sm" onClick={changeBowler} disabled={!nextBowler}>Set bowler</button>
              <span className="hint">Quota: {cfg.maxOversPerBowler} overs per bowler</span>
            </div>
          </div>

          {showCorrection && (
            <div className="inline-panel">
              <div className="field"><label>New runs for last delivery</label><select className="select" value={correctionRuns} onChange={(e) => setCorrectionRuns(Number(e.target.value))}>{[0, 1, 2, 3, 4, 5, 6].map((r) => <option key={r}>{r}</option>)}</select></div>
              <button className="btn btn-primary" onClick={correct}>Save correction (audited)</button>
            </div>
          )}

          <div className="field" style={{ marginTop: 14 }}>
            <label>Optional commentary</label>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. driven through extra cover" />
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
            {state.activeInnings === 1 && <button className="btn btn-ghost" onClick={endInnings}>End innings</button>}
            {state.activeInnings === 2 && <button className="btn btn-dark" onClick={complete}>Complete match</button>}
          </div>
          <p className="hint" style={{ marginTop: 12 }}><ShieldCheck size={12} style={{ verticalAlign: -2 }} /> Every delivery and undo is appended to an auditable event history. Nothing is silently overwritten.</p>
        </div>

        <div className="stack">
          <div className="card card-pad">
            <div className="card-head"><h3 className="card-title">Shot tracker</h3><span className="badge">{inn.shots.length} shots</span></div>
            <ShotWagonWheelPicker shots={inn.shots} onPick={setShot} />
          </div>
          <div className="grid-2">
            <div className="card card-pad"><div className="card-head"><h3 className="card-title">Pitch map</h3></div><PitchMapPicker onPick={setPitch} points={inn.shots.filter((s) => s.pitch).map((s) => ({ line: s.pitch!.line, length: s.pitch!.length, label: s.type, runs: s.runs }))} /></div>
            <div className="card card-pad"><div className="card-head"><h3 className="card-title">Field settings</h3></div><FieldVisualizer /></div>
          </div>
        </div>
      </div>

      {showWicket && <div className="modal-backdrop">
        <div className="modal-panel wicket-modal" role="dialog" aria-modal="true">
          <div className="card-head"><h3 className="card-title">Wicket — {inn.striker} out</h3><span className="badge" style={{ background: "var(--live)", color: "#fff" }}>WICKET</span></div>
          <div className="field"><label>How was the wicket taken? *</label><select className="select" value={dismissal} onChange={(e) => setDismissal(e.target.value as DismissalType)}>{DISMISSALS.map((d) => <option key={d}>{d}</option>)}</select></div>
          <div className="field"><label>Fielder (optional)</label><input className="input" value={fielder} onChange={(e) => setFielder(e.target.value)} placeholder="Fielder name" /></div>
          {availableBatters.length > 0 ? (
            <div className="field"><label>New batter * — scoring is blocked until selected</label>
              <select className="select" value={newBatter} onChange={(e) => setNewBatter(e.target.value)}>
                <option value="">Choose incoming batter…</option>
                {availableBatters.map((b) => <option key={b.name}>{b.name}</option>)}
              </select>
              <span className="hint">{availableBatters.length} batter{availableBatters.length === 1 ? "" : "s"} available</span>
            </div>
          ) : (
            <p className="hint" style={{ color: "var(--live)" }}>No batters left — recording this wicket ends the innings and starts the next one. Score stays unchanged.</p>
          )}
          <button className="btn btn-danger" disabled={availableBatters.length > 0 && !newBatter} onClick={() => score(0, { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 }, { type: dismissal, batterName: inn.striker, fielder: fielder || undefined, newBatter: newBatter || undefined })}>
            {availableBatters.length ? "Record wicket & continue" : "Record all out & next innings"}
          </button>
        </div>
      </div>}
      {awaitingBowler && (
        <div className="modal-backdrop">
          <div className="modal-panel over-modal" role="dialog" aria-modal="true">
            <div className="over-modal-head">
              <span className="over-modal-icon">⑥</span>
              <div><div className="eyebrow">Over complete</div><h3 className="card-title">{Math.floor(inn.legalBalls / 6)}.{inn.legalBalls % 6} ov — choose the next bowler</h3></div>
            </div>
            <p className="hint">A new bowler is required — no bowler may bowl two overs in a row, so the previous bowler is not listed. The first eligible option is preselected; you can override it. Quota: {cfg.maxOversPerBowler} overs per bowler. This change is recorded in the match audit trail.</p>
            <div className="field"><label>Next bowler — {bowlingName} *</label>
              <select className="select" autoFocus value={nextBowler} onChange={(e) => setNextBowler(e.target.value)}>
                <option value="">Select bowler…</option>
                {bowlerOptions.map((name) => {
                  const b = inn.bowlers.find((x) => x.name === name);
                  return <option key={name}>{name} — {b ? `${Math.floor(b.balls / 6)}.${b.balls % 6} ov, ${b.wickets} wkt` : ""}</option>;
                })}
              </select>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button className="btn btn-primary" disabled={!nextBowler} onClick={changeBowler}>Confirm bowler & continue</button>
              <button className="btn btn-ghost" disabled={!nextBowler} onClick={() => setNextBowler(bowlerOptions.find((n) => n !== inn.bowler) ?? "")}>Suggest next</button>
            </div>
            <p className="hint" style={{ marginTop: 10 }}>Scoring controls are locked until a bowler is confirmed.</p>
          </div>
        </div>
      )}
    </>
  );
}
