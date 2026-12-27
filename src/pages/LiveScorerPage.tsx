import { useEffect, useMemo, useState } from "react";
import { Bell, Mic, RotateCcw, Share2, ShieldCheck, Wifi, WifiOff } from "lucide-react";
import { listenOnce, parseVoiceCommand, playVoiceTone, type VoiceCommand } from "@/lib/voiceScoring";
import { PitchMapPicker } from "@/components/PitchMapPicker";
import { FieldVisualizer } from "@/components/FieldVisualizer";
import type { PitchLocation } from "@/types";
import { BallDot, LiveBadge } from "@/components/Broadcast";
import { enableNotifications, notify } from "@/lib/notifications";
import { ShotWagonWheelPicker } from "@/components/ShotWagonWheelPicker";
import { pendingSync, store, useRunovaData, userStore } from "@/data/store";
import { canScoreTeam, rolesForPlayer } from "@/domain/team";
import { publishMatchToPassports } from "@/domain/publish";
import { matchSummary } from "@/lib/ai";
import { superOverFinalResult } from "@/domain/superOver";
import { scorecardCard, shareImage } from "@/lib/shareCards";
import { downloadCard, shareLink } from "@/lib/sharing";
import { DISMISSALS } from "@/domain/matchRules";
import { eligibleBowlers, lastEffectiveDelivery, powerplayStatus, replayMatchEvents, targetInfo, winProbability } from "@/domain/scoringEngine";
import { navigate } from "@/router";
import type { DismissalType, Extras, Match, MatchConfig, Shot } from "@/types";

interface Props { matchId: string }

const runRate = (runs: number, balls: number) => balls > 0 ? ((runs / balls) * 6).toFixed(2) : "0.00";
const FREE_HIT_DISMISSALS: DismissalType[] = ["run out", "hit wicket", "obstructing the field", "timed out"];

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
  const [correctionSeq, setCorrectionSeq] = useState<number | null>(null);
  const [correctionExtras, setCorrectionExtras] = useState<Extras>({ wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 });
  const [correctionWicket, setCorrectionWicket] = useState<DismissalType | "">("");
  const [shareNotice, setShareNotice] = useState("");
  const [resumeBatter, setResumeBatter] = useState("");
  const [awaitingInnings, setAwaitingInnings] = useState(false);
  const [openingStriker, setOpeningStriker] = useState("");
  const [openingNonStriker, setOpeningNonStriker] = useState("");
  const [openingBowler, setOpeningBowler] = useState("");
  const [editLineup, setEditLineup] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [subName, setSubName] = useState("");
  const [subFor, setSubFor] = useState("");
  const [matchNotes, setMatchNotes] = useState("");
  const [note, setNote] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  const [nextBowler, setNextBowler] = useState("");
  const [voiceCommand, setVoiceCommand] = useState<VoiceCommand | null>(null);
  const [voiceError, setVoiceError] = useState("");
  const [voiceText, setVoiceText] = useState("");
  const [voiceLang, setVoiceLang] = useState("en-IN");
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
  const dismissalOptions = state?.freeHit ? DISMISSALS.filter((d) => FREE_HIT_DISMISSALS.includes(d)) : DISMISSALS;

  useEffect(() => {
    if (state?.freeHit && !FREE_HIT_DISMISSALS.includes(dismissal)) setDismissal("run out");
  }, [state?.freeHit]);

  useEffect(() => {
    if (!match || !state || match.status !== "live") return;
    const started = match.events.some((e) => e.kind === "INNINGS_START" && e.innings === state.activeInnings);
    if (started) return;
    const inn = state.innings[state.activeInnings - 1];
    setAwaitingInnings(true);
    setOpeningStriker(inn.striker || inn.batters[0]?.name || "");
    setOpeningNonStriker(inn.nonStriker || inn.batters[1]?.name || "");
    setOpeningBowler(inn.bowler || eligibleBowlers(state, match.config, true)[0] || "");
  }, [state?.activeInnings, match?.id]);

  useEffect(() => {
    if (!match || !state?.result || match.status === "completed") return;
    store.appendEvent(match.id, { kind: "MATCH_END", id: crypto.randomUUID(), seq: match.events.length + 1, at: new Date().toISOString() });
    store.setMatchStatus(match.id, "completed");
    const added = publishMatchToPassports(match, data);
    void matchSummary(state, match.config).then((result) => store.setMatchSummary(match.id, result.text));
    notify("Match result", `${match.config.title}: ${state.result}${added ? ` · ${added} passport records published` : ""}`);
  }, [match?.id, match?.status, state?.result]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!match || match.status !== "live" || showWicket || showCorrection || awaitingBowler || awaitingInnings || locked) return;
      if (/^[0-6]$/.test(e.key)) { e.preventDefault(); score(Number(e.key)); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });

  useEffect(() => { setMatchNotes(match?.notes ?? ""); }, [match?.id, match?.notes]);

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

  const viewer = userStore.get();
  const myPlayer = data.players.find((p) => p.signUpNo === viewer?.signUpNo);
  const linkedTeams = data.teams.filter((t) => [match.config.teamA.teamId, match.config.teamB.teamId].includes(t.id));
  const myRoles = linkedTeams.flatMap((t) => rolesForPlayer(t, myPlayer?.id, viewer?.phone, data.players));
  if (viewer && myRoles.length > 0 && !canScoreTeam(myRoles)) {
    return <div className="card card-pad empty"><h3>Scoring restricted</h3><p>Your team role ({myRoles.join(", ")}) does not allow scoring this match. Ask an Owner, Admin, Scorer or Captain.</p><button className="btn btn-ghost" onClick={() => navigate("/fixtures")}>Back to fixtures</button></div>;
  }

  const cfg = match.config;
  const inn = state.innings[state.activeInnings - 1];
  const battingName = state.activeInnings === 1 ? cfg.teamA.name : cfg.teamB.name;
  const bowlingName = state.activeInnings === 1 ? cfg.teamB.name : cfg.teamA.name;
  const lastDelivery = [...match.events].reverse().find((e) => e.kind === "DELIVERY");
  const effectiveBall = lastEffectiveDelivery(match.events);
  const canCorrect = !!effectiveBall && match.status === "live" && !state.result;
  const openCorrection = (seq?: number) => {
    const target = seq === undefined ? effectiveBall : match.events.find((e) => e.kind === "DELIVERY" && e.seq === seq);
    if (!target || target.kind !== "DELIVERY") return;
    setCorrectionSeq(target.seq);
    setCorrectionRuns(target.runs);
    setCorrectionExtras({ ...target.extras });
    setCorrectionWicket(target.wicket?.type ?? "");
    setShowCorrection(true);
  };
  const winPct = winProbability(state, cfg);

  const nextSeq = () => match.events.length + 1;
  const score = (runs: number, extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 }, wicket?: { type: DismissalType; batterName: string; fielder?: string; newBatter?: string }) => {
    // The wicket modal calls score() to confirm the delivery; the scoring pad is
    // already disabled via pointerEvents while the modal is open, so no extra guard here.
    if (match.status !== "live" || awaitingBowler || awaitingInnings || locked || state.result) return;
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
    if (!effectiveBall || match.status !== "live" || state.result) return;
    store.appendEvent(match.id, { kind: "UNDO", id: crypto.randomUUID(), seq: nextSeq(), targetSeq: effectiveBall.seq, at: new Date().toISOString() });
    setShowCorrection(false); setCorrectionSeq(null);
  };
  const correct = () => {
    if (!canCorrect || !effectiveBall) return;
    const targetSeq = correctionSeq ?? effectiveBall.seq;
    const original = match.events.find((e) => e.kind === "DELIVERY" && e.seq === targetSeq);
    const originalWicket = original?.kind === "DELIVERY" ? original.wicket : undefined;
    store.appendEvent(match.id, {
      kind: "CORRECTION", id: crypto.randomUUID(), seq: nextSeq(), targetSeq,
      payload: {
        runs: correctionRuns,
        extras: correctionExtras,
        wicket: correctionWicket ? {
          type: correctionWicket,
          batterName: originalWicket?.batterName ?? inn.striker,
          fielder: originalWicket?.fielder,
          newBatter: originalWicket?.newBatter,
        } : undefined,
        shot: original?.kind === "DELIVERY" ? original.shot : undefined,
        commentary: original?.kind === "DELIVERY" ? original.commentary : undefined,
      },
      at: new Date().toISOString(),
    });
    setShowCorrection(false); setCorrectionSeq(null);
  };
  const endInnings = () => {
    store.appendEvent(match.id, { kind: "INNINGS_END", id: crypto.randomUUID(), seq: nextSeq(), innings: state.activeInnings as 1 | 2, at: new Date().toISOString() });
  };
  const complete = () => {
    store.appendEvent(match.id, { kind: "MATCH_END", id: crypto.randomUUID(), seq: nextSeq(), at: new Date().toISOString() });
    store.setMatchStatus(match.id, "completed");
    notify("Match result", `${cfg.title}: ${state.result ?? "completed"}`);
  };
  const flashNotice = (message: string) => { setShareNotice(message); window.setTimeout(() => setShareNotice(""), 2600); };
  const shareLive = async () => {
    void store.pushNow();
    const url = `${window.location.origin}${window.location.pathname}#/p/match/${match.id}`;
    flashNotice(await shareLink({ title: `${cfg.title} — live score`, text: `Watch ${cfg.title} live on RUNOVA`, url }));
  };
  const saveMatch = async () => {
    const guest = !userStore.get();
    let dbSaved = false;
    if (!guest) {
      try { dbSaved = await store.pushNow(); } catch { dbSaved = false; }
    }
    const card = downloadCard(scorecardCard(cfg, state), `${cfg.title.replace(/[^\w-]+/g, "-")}-scorecard.png`);
    flashNotice(guest
      ? `Saved on this device · ${card}. Sign in to sync to your account.`
      : dbSaved
        ? `Saved to your account · ${card}`
        : `Saved on this device · ${card}. Sync will retry when online.`);
  };
  const startSuperOver = () => {
    const superConfig: MatchConfig = {
      ...cfg, title: `Super Over of ${cfg.title}`, overs: 1, powerplayOvers: 0,
      maxOversPerBowler: 1, superOver: false, tournamentId: undefined,
    };
    const created: Match = store.addMatch(superConfig);
    store.linkMatchParent(created.id, match.id);
    navigate(`/matches/${created.id}/score`);
  };

  const captureVoice = () => {
    setListening(true); setVoiceError(""); setVoiceCommand(null);
    void listenOnce(voiceLang).then((text) => {
      setVoiceText(text);
      const parsed = parseVoiceCommand(text);
      setVoiceCommand(parsed);
      playVoiceTone(parsed ? "ok" : "error");
      if (!parsed) setVoiceError(`Heard "${text}" — say a run (four), an extra (wide), or a wicket (wicket bowled).`);
    }).catch((e: Error) => { playVoiceTone("error"); setVoiceError(e.message); }).finally(() => setListening(false));
  };

  const openLineupEditor = () => {
    setOpeningStriker(inn.striker || inn.batters[0]?.name || "");
    setOpeningNonStriker(inn.nonStriker || inn.batters[1]?.name || "");
    setOpeningBowler(inn.bowler || eligibleBowlers(state, cfg, true)[0] || "");
    setEditLineup(true);
  };

  const confirmVoice = () => {
    if (!voiceCommand) return;
    playVoiceTone("ok");
    if (voiceCommand.wicket) {
      setDismissal(voiceCommand.wicket); setNewBatter(""); setShowWicket(true);
    } else score(voiceCommand.runs, voiceCommand.extras);
    setVoiceCommand(null);
  };

  const availableBatters = inn.batters.filter((b) => !b.out && b.name !== inn.striker && b.name !== inn.nonStriker);
  const allOutIndex = state.innings.findIndex((i) => i.batters.length > 0 && i.wickets >= Math.max(1, i.batters.length - 1));
  const allOut = allOutIndex >= 0;
  const striker = inn.batters.find((b) => b.name === inn.striker);
  const nonStriker = inn.batters.find((b) => b.name === inn.nonStriker);
  const bowler = inn.bowlers.find((b) => b.name === inn.bowler);
  const bowlerOptions = eligibleBowlers(state, cfg, true);
  const overBowlerOptions = eligibleBowlers(state, cfg);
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
      {!userStore.get() && <div className="guest-banner" style={{ width: "100%" }}>
        <span>Scoring as Guest — Login later to save this match to your profile</span>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate("/auth")}>Login</button>
      </div>}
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
          <span className={`badge ${online && !pendingSync() ? "badge-lime" : ""}`}>{online ? <><Wifi size={12} /> {pendingSync() ? "Syncing queued events…" : "Online · all events saved"}</> : <><WifiOff size={12} /> Offline · scoring continues locally</>}</span>
          <button className="btn btn-ghost" onClick={() => setLocked((v) => !v)}>{locked ? "🔒 Locked" : "🔓 Lock"}</button>
          <button className="btn btn-ghost" onClick={() => { void enableNotifications().then((ok: boolean) => setVoiceError(ok ? "Match notifications enabled." : "Notifications were not permitted.")); }}><Bell size={14} /> Alerts</button>
          <button className="btn btn-ghost" onClick={() => void shareLive()}><Share2 size={14} /> Share live</button>
          <button className="btn btn-primary" onClick={() => void saveMatch()}>Save match</button>
          <button className="btn btn-ghost" onClick={() => navigate(`/matches/${match.id}`)}>Match centre</button>
          {shareNotice && <span className="share-notice">{shareNotice}</span>}
        </div>
      </div>

      {state.freeHit && <div className="free-hit-banner"><b>FREE HIT</b> — next ball is free. Only run out, hit wicket, obstruction or timed out can dismiss the batter.</div>}
      {(() => { const p = powerplayStatus(cfg, inn.legalBalls); return p.active ? <div className="powerplay-banner">⚡ Powerplay active · over {p.over} of {p.total}</div> : p.total > 0 ? <div className="powerplay-badge">Powerplay over · fielding restrictions ended</div> : null; })()}
      {state.superOverRequired && <div className="free-hit-banner super-over"><b>SUPER OVER REQUIRED</b> <button className="btn btn-primary btn-sm" onClick={startSuperOver}>Start Super Over</button></div>}

      {state.result && match.status === "completed" && <div className="match-end-card">
        <span className="badge badge-lime">Match complete</span>
        <h2 className="match-end-result">{state.result}</h2>
        <p className="page-sub">{cfg.title} · {cfg.format} · {cfg.venue}</p>
        {match.parentMatchId && (() => {
          const parent = matches.find((m) => m.id === match.parentMatchId);
          return parent ? <div className="inline-panel" style={{ maxWidth: 620, margin: "14px auto", textAlign: "left" }}>
            <div className="card-title">Final result · linked to original match</div>
            <p className="hint num">{superOverFinalResult(parent.config, state)}</p>
            <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => navigate(`/matches/${parent.id}`)}>View original match · {parent.config.title}</button>
          </div> : null;
        })()}
        {match.summary && <div className="card card-pad" style={{ maxWidth: 620, margin: "16px auto", textAlign: "left" }}>
          <div className="card-head"><h3 className="card-title">AI match summary</h3><span className="badge badge-lime">Grounded</span></div>
          <p className="hint" style={{ whiteSpace: "pre-line", fontSize: 13 }}>{match.summary}</p>
        </div>}
        <div className="hero-actions" style={{ justifyContent: "center" }}>
          <button className="btn btn-primary" onClick={() => void shareLive()}><Share2 size={15} /> Share result</button>
          <button className="btn btn-ghost" onClick={() => navigate(`/matches/${match.id}`)}>View scorecard</button>
          <button className="btn btn-primary" onClick={() => void saveMatch()}>Save match</button>
          <button className="btn btn-ghost" onClick={() => void shareImage(scorecardCard(cfg, state), `${cfg.title} scorecard`)}>Scorecard image</button>
          <button className="btn btn-ghost" onClick={() => void shareLive()}>Copy public link</button>
          {shareNotice && <span className="share-notice">{shareNotice}</span>}
          {(state.superOverRequired || state.result.toLowerCase().includes("tied")) && <button className="btn btn-ghost" onClick={startSuperOver}>Start Super Over</button>}
          <button className="btn btn-ghost" onClick={() => navigate("/")}>Back to Home</button>
        </div>
      </div>}

      <section className="scoreboard">
        <div>
          <div className="stat-label">{battingName}</div>
          <div className="score-line"><span className="num">{inn.runs}/{inn.wickets}</span><span className="overs">{Math.floor(inn.legalBalls / 6)}.{inn.legalBalls % 6} ov</span></div>
          <div className="hint">RR {runRate(inn.runs, inn.legalBalls)}{state.target ? ` · Need ${Math.max(0, state.target - inn.runs)} off ${Math.max(0, cfg.overs * 6 - inn.legalBalls)}` : ""}</div>
        </div>
        <div style={{ flex: 1, minWidth: 180 }}>
          <div className="hint">vs {bowlingName}</div>
          {state.target && (() => { const t = targetInfo(state, cfg); return <div className="rrr-hero"><div className="stat-label">Need {t.runsNeeded} off {t.ballsLeft} · Target {t.target}</div><div className="stat-value num">RRR {t.rrr}</div></div>; })()}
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
            {inn.recentBalls.length === 0 ? <span className="hint">No deliveries yet</span> : inn.recentBalls.slice(-8).map((b) => <button key={b.seq} className="ball-button" title={`Correct delivery #${b.seq}`} onClick={() => openCorrection(b.seq)}><BallDot value={b.wicket ? "W" : Object.values(b.extras).some(Boolean) ? "E" : b.runs} /></button>)}
          </div>
          <div className="hint" style={{ marginTop: 10 }}>Tap a ball to correct it · Extras: {inn.extras.wides + inn.extras.noBalls + inn.extras.byes + inn.extras.legByes + inn.extras.penalty}</div>
          <div className="hint" style={{ marginTop: 4 }}>Wickets: {inn.fallOfWickets.length ? inn.fallOfWickets.map((f) => `${f.batter} ${f.runs}/${f.over}`).join(", ") : "None yet"}</div>
        </div>
      </div>

      <div className="card card-pad" style={{ marginTop: 18 }}>
        <div className="card-head"><h3 className="card-title">Batting & bowling lineup</h3>
          <button className="btn btn-ghost btn-sm" disabled={inn.legalBalls > 0 || match.status !== "live"} onClick={openLineupEditor}>Edit opening lineup</button>
        </div>
        <p className="hint">Opening pair and bowler can be edited before the first ball. After that, use the wicket and over-complete prompts — every change is recorded.</p>
        <div className="grid-2" style={{ marginTop: 12 }}>
          <div>
            <div className="stat-label">Batting order · {battingName}</div>
            <div className="lineup-list">{inn.batters.map((b) => <div key={b.name} className={`lineup-row ${b.out ? "out" : ""}`}>
              <span className="num">{b.order}</span><span className="row-main">{b.name}</span>
              {b.name === inn.striker && <span className="badge badge-lime">Striker</span>}
              {b.name === inn.nonStriker && <span className="badge">Non-striker</span>}
              {b.retiredHurt && <span className="badge">Retired hurt</span>}
              {b.out && <span className="badge">Out · {b.dismissal}</span>}
              <span className="hint num">{b.runs} ({b.balls})</span>
            </div>)}</div>
          </div>
          <div>
            <div className="stat-label">Bowling lineup · {bowlingName}</div>
            <div className="lineup-list">{inn.bowlers.length === 0 ? <span className="hint">No bowler selected yet.</span> : inn.bowlers.map((b) => <div key={b.name} className={`lineup-row ${b.name === inn.bowler ? "current" : ""}`}>
              <span className="hint num">{Math.floor(b.balls / 6)}.{b.balls % 6}</span><span className="row-main">{b.name}</span>
              {b.name === inn.bowler && <span className="badge badge-lime">Bowling</span>}
              <span className="hint num">{b.runs} runs · {b.wickets} wkt · {Math.floor(b.balls / 6)}/{cfg.maxOversPerBowler} ov</span>
              <button className="btn btn-ghost btn-sm" disabled={match.status !== "live"} onClick={() => {
                store.appendEvent(match.id, { kind: "BOWLER_CHANGE", id: crypto.randomUUID(), seq: nextSeq(), innings: state.activeInnings as 1 | 2, bowler: b.name, at: new Date().toISOString() });
                setAwaitingBowler(false); setNextBowler("");
              }}>Set</button>
            </div>)}</div>
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 18, alignItems: "start" }}>
        <div className="card card-pad">
          <div className="card-head"><h3 className="card-title">Scoring controls</h3><span className="hint">Keys 0–6 work on desktop</span></div>
          <div className="voice-quick">
            <button className={`mic-fab ${listening ? "listening" : ""}`} disabled={listening || locked || awaitingBowler || awaitingInnings || showWicket || match.status !== "live"} onClick={captureVoice} title="Hold phone near the ground, then tap and speak"><Mic size={28} /></button>
            <div style={{ flex: 1 }}>
              <div className="card-title">{listening ? "Listening…" : "Tap to call the ball"}</div>
              <p className="hint">{voiceText ? `Heard: "${voiceText}"` : "Say: four, wide, no ball two runs, wicket bowled, chaar, vicket."}</p>
              {voiceCommand && <button className="btn btn-primary btn-sm" style={{ marginTop: 6 }} onClick={confirmVoice}>Confirm {voiceCommand.label}</button>}
              {voiceError && <div style={{ marginTop: 6 }}><p className="error-text">{voiceError}</p><button className="btn btn-ghost btn-sm" onClick={captureVoice}>Try again</button><p className="hint">Noisy ground? Hold the phone closer and say just the call — "four", "wide", "viket".</p></div>}
            </div>
          </div>
          <div className="run-pad" style={{ opacity: locked || showWicket ? 0.45 : 1, pointerEvents: locked || showWicket || awaitingInnings ? "none" : "auto" }}>
            {[0, 1, 2, 3, 4, 5, 6].map((r) => <button key={r} className="run-btn" disabled={awaitingBowler} onClick={() => score(r)}>{r}</button>)}
          </div>
          <div className="control-grid" style={{ opacity: locked || showWicket ? 0.45 : 1, pointerEvents: locked || showWicket || awaitingInnings ? "none" : "auto" }}>
            <button className="btn btn-ghost extra-btn" disabled={awaitingBowler} onClick={() => score(0, { wides: 1, noBalls: 0, byes: 0, legByes: 0, penalty: 0 })}>Wide</button>
            <button className="btn btn-ghost extra-btn" disabled={awaitingBowler} onClick={() => score(0, { wides: 0, noBalls: 1, byes: 0, legByes: 0, penalty: 0 })}>No-ball</button>
            <button className="btn btn-ghost extra-btn" disabled={awaitingBowler} onClick={() => score(0, { wides: 0, noBalls: 0, byes: 1, legByes: 0, penalty: 0 })}>Bye</button>
            <button className="btn btn-ghost extra-btn" disabled={awaitingBowler} onClick={() => score(0, { wides: 0, noBalls: 0, byes: 0, legByes: 1, penalty: 0 })}>Leg-bye</button>
            <button className="btn btn-ghost extra-btn" disabled={awaitingBowler} onClick={() => score(0, { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 5 })}>Penalty +5</button>
            <button className="btn btn-ghost extra-btn" disabled={awaitingBowler} onClick={() => { setDismissal("retired hurt"); setNewBatter(""); setShowWicket(true); }}>Retire hurt</button>
            <button className="btn btn-danger big-action" disabled={awaitingBowler} onClick={() => { setDismissal("bowled"); setNewBatter(""); setShowWicket(true); }}>Wicket</button>
            <button className="btn btn-danger big-action" disabled={!effectiveBall || match.status !== "live" || !!state.result} onClick={undo}><RotateCcw size={16} /> Undo last ball</button>
            <button className="btn btn-ghost big-action" disabled={!canCorrect} onClick={() => openCorrection()}>Correct ball</button>
          </div>

          <div className="inline-panel">
            <div className="card-title">Voice scoring</div>
            <p className="hint">Say "four", "wide", "wicket bowled", "no ball two runs", or Hinglish "chaar", "viket bowled". Nothing is logged until you confirm.</p>
            <div className="chip-row"><select className="select" style={{ maxWidth: 160 }} value={voiceLang} onChange={(e) => setVoiceLang(e.target.value)}><option value="en-IN">English</option><option value="hi-IN">हिंदी + English</option></select></div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <button className="btn btn-ghost btn-sm" disabled={listening} onClick={captureVoice}><Mic size={14} /> {listening ? "Listening…" : "Speak"}</button>
              {voiceCommand && <><span className="badge badge-lime">{voiceCommand.label}</span><button className="btn btn-primary btn-sm" disabled={showWicket || awaitingBowler || awaitingInnings} onClick={confirmVoice}>Confirm</button></>}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              <input className="input" style={{ maxWidth: 260 }} value={voiceText} onChange={(e) => setVoiceText(e.target.value)} placeholder="Or type: four, wide, wicket caught" />
              <button className="btn btn-ghost btn-sm" onClick={() => {
                const parsed = parseVoiceCommand(voiceText);
                setVoiceCommand(parsed);
                playVoiceTone(parsed ? "ok" : "error");
                setVoiceError(parsed ? "" : `Could not parse: "${voiceText}"`);
              }}>Parse command</button>
            </div>
            {voiceError && <p className="error-text" style={{ marginTop: 8 }}>{voiceError}</p>}
          </div>

          <div className="inline-panel">
            <div className="card-title">Private match notes</div>
            <p className="hint">Only you can see these — never shown on the public scorecard.</p>
            <textarea className="textarea" value={matchNotes} onChange={(e) => setMatchNotes(e.target.value)} placeholder="e.g. scored from the pavilion, rain break after 12 overs" />
            <button className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => store.setMatchNotes(match.id, matchNotes)}>Save notes</button>
          </div>

          <div className="inline-panel">
            <div className="card-head"><h3 className="card-title">Substitute during match</h3><button className="btn btn-ghost btn-sm" onClick={() => setSubOpen((v) => !v)}>{subOpen ? "Close" : "Add substitute"}</button></div>
            {subOpen && <div className="stack">
              <div className="field"><label>Substitute name</label><input className="input" value={subName} onChange={(e) => setSubName(e.target.value)} placeholder="Player name" /></div>
              <div className="field"><label>Substitute for</label><select className="select" value={subFor} onChange={(e) => setSubFor(e.target.value)}><option value="">Choose player…</option>{inn.batters.filter((b) => !b.substitute).map((b) => <option key={b.name}>{b.name}</option>)}</select></div>
              <button className="btn btn-primary btn-sm" disabled={!subName.trim() || !subFor} onClick={() => {
                store.appendEvent(match.id, { kind: "SUBSTITUTE", id: crypto.randomUUID(), seq: nextSeq(), innings: state.activeInnings as 1 | 2, name: subName.trim(), forPlayer: subFor, at: new Date().toISOString() });
                setSubName(""); setSubFor(""); setSubOpen(false);
              }}>Add & allow batting/bowling</button>
              <p className="hint">The substitute can bat and bowl immediately. Recorded in the audit trail.</p>
            </div>}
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
              {nextBowler && nextBowler === inn.bowler && <span className="hint" style={{ color: "var(--warn)" }}>That is the current bowler — a different bowler is required at the end of an over.</span>}
            </div>
          </div>

          {inn.batters.some((b) => b.retiredHurt && !b.out) && <div className="inline-panel">
            <div className="card-title">Retired hurt — resume a batter</div>
            <p className="hint">A retired batter may return later. This is recorded in the audit trail and does not count as a wicket.</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <select className="select" style={{ maxWidth: 220 }} value={resumeBatter} onChange={(e) => setResumeBatter(e.target.value)}>
                <option value="">Choose batter…</option>
                {inn.batters.filter((b) => b.retiredHurt && !b.out).map((b) => <option key={b.name}>{b.name}</option>)}
              </select>
              <button className="btn btn-ghost btn-sm" disabled={!resumeBatter} onClick={() => {
                store.appendEvent(match.id, { kind: "BATTER_RESUME", id: crypto.randomUUID(), seq: nextSeq(), innings: state.activeInnings as 1 | 2, batter: resumeBatter, at: new Date().toISOString() });
                setResumeBatter("");
              }}>Resume batter</button>
            </div>
          </div>}

          {showCorrection && (
            <div className="inline-panel">
              <div className="card-title">Correct delivery {correctionSeq ? `#${correctionSeq}` : ""}</div>
              <p className="hint">Changes are appended as a correction event — the original ball stays in the audit trail.</p>
              <div className="form-grid">
                <div className="field"><label>Runs off bat</label><select className="select" value={correctionRuns} onChange={(e) => setCorrectionRuns(Number(e.target.value))}>{[0, 1, 2, 3, 4, 5, 6].map((r) => <option key={r}>{r}</option>)}</select></div>
                <div className="field"><label>Dismissal</label><select className="select" value={correctionWicket} onChange={(e) => setCorrectionWicket(e.target.value as DismissalType | "")}>
                  <option value="">None</option>
                  {DISMISSALS.map((d) => <option key={d}>{d}</option>)}
                </select></div>
                {(["wides", "noBalls", "byes", "legByes"] as const).map((key) => <div className="field" key={key}>
                  <label>{key === "noBalls" ? "No-balls" : key.charAt(0).toUpperCase() + key.slice(1)}</label>
                  <select className="select" value={correctionExtras[key]} onChange={(e) => setCorrectionExtras((c) => ({ ...c, [key]: Number(e.target.value) }))}>
                    {[0, 1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}
                  </select>
                </div>)}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button className="btn btn-primary" onClick={correct}>Save correction (audited)</button>
                <button className="btn btn-ghost" onClick={() => setShowCorrection(false)}>Cancel</button>
              </div>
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

      {(awaitingInnings || editLineup) && state && <div className="modal-backdrop">
        <div className="modal-panel" role="dialog" aria-modal="true">
          <div className="card-head"><h3 className="card-title">Innings {state.activeInnings} — set the opening lineup</h3><span className="badge badge-lime">START</span></div>
          <p className="hint">Choose the opening batters and bowler before scoring. This is recorded in the match audit trail; scoring stays locked until confirmed.</p>
          <div className="form-grid">
            <div className="field"><label>Opening striker *</label><select className="select" value={openingStriker} onChange={(e) => setOpeningStriker(e.target.value)}>
              <option value="">Choose…</option>
              {inn.batters.filter((b) => !b.out).map((b) => <option key={b.name} disabled={b.name === openingNonStriker}>{b.name}</option>)}
            </select></div>
            <div className="field"><label>Non-striker *</label><select className="select" value={openingNonStriker} onChange={(e) => setOpeningNonStriker(e.target.value)}>
              <option value="">Choose…</option>
              {inn.batters.filter((b) => !b.out).map((b) => <option key={b.name} disabled={b.name === openingStriker}>{b.name}</option>)}
            </select></div>
            <div className="field"><label>Opening bowler *</label><select className="select" value={openingBowler} onChange={(e) => setOpeningBowler(e.target.value)}>
              <option value="">Choose…</option>
              {eligibleBowlers(state, cfg, true).map((name) => <option key={name}>{name}</option>)}
            </select></div>
          </div>
          <button className="btn btn-primary" disabled={!openingStriker || !openingNonStriker || !openingBowler || openingStriker === openingNonStriker} onClick={() => {
            store.appendEvent(match.id, {
              kind: "INNINGS_START", id: crypto.randomUUID(), seq: nextSeq(), innings: state.activeInnings as 1 | 2,
              striker: openingStriker, nonStriker: openingNonStriker, bowler: openingBowler, at: new Date().toISOString(),
            });
            setAwaitingInnings(false); setEditLineup(false);
          }}>{editLineup ? "Save lineup" : "Confirm lineup & start scoring"}</button>
          {editLineup && <button className="btn btn-ghost" style={{ marginLeft: 8 }} onClick={() => setEditLineup(false)}>Cancel</button>}
        </div>
      </div>}

      {showWicket && <div className="modal-backdrop">
        <div className="modal-panel wicket-modal" role="dialog" aria-modal="true">
          <div className="card-head"><h3 className="card-title">{dismissal === "retired hurt" ? "Retire hurt" : `Wicket — ${inn.striker} out`}</h3><span className="badge" style={{ background: "var(--live)", color: "#fff" }}>{dismissal === "retired hurt" ? "RETIRE" : "WICKET"}</span></div>
          {state.freeHit && <p className="hint" style={{ color: "var(--live)" }}>Free hit: only run out, hit wicket, obstruction or timed out are valid dismissals.</p>}
          <div className="field"><label>How was the wicket taken? *</label><select className="select" value={dismissal} onChange={(e) => setDismissal(e.target.value as DismissalType)}>{dismissalOptions.map((d) => <option key={d}>{d}</option>)}{dismissal === "retired hurt" && !dismissalOptions.includes(dismissal) && <option>{dismissal}</option>}</select></div>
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
          <button className="btn btn-danger" disabled={dismissal !== "retired hurt" && availableBatters.length > 0 && !newBatter} onClick={() => score(0, { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 }, { type: dismissal, batterName: inn.striker, fielder: fielder || undefined, newBatter: newBatter || undefined })}>
            {dismissal === "retired hurt" ? "Record retirement & continue" : availableBatters.length ? "Record wicket & continue" : "Record all out & next innings"}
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
                {overBowlerOptions.map((name) => {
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
