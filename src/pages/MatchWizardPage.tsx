import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Play } from "lucide-react";
import { CoinToss3D } from "@/components/CoinToss3D";
import { PlayerLookup } from "@/components/PlayerLookup";
import { store, useRunovaData } from "@/data/store";
import { allocateOvers, FORMATS, GROUND_RULES, GULLY_PRESETS } from "@/domain/matchRules";
import { navigate } from "@/router";
import type { MatchConfig, SquadPlayer } from "@/types";

const STEPS = ["Basics", "Teams", "Playing XI", "Rules", "Toss", "Confirm"];
const today = () => new Date().toISOString().slice(0, 10);

interface SquadState {
  A: SquadPlayer[];
  B: SquadPlayer[];
}

export function MatchWizardPage() {
  const data = useRunovaData();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState("T20");
  const [date, setDate] = useState(today());
  const [time, setTime] = useState("18:00");
  const [venue, setVenue] = useState("");
  const [region, setRegion] = useState("");
  const [tournamentId, setTournamentId] = useState("");
  const [overs, setOvers] = useState(20);
  const [ballType, setBallType] = useState("Tennis-ball");
  const [teamAId, setTeamAId] = useState("");
  const [teamBId, setTeamBId] = useState("");
  const [tossResult, setTossResult] = useState<"Heads" | "Tails" | null>(null);
  const [callingTeam, setCallingTeam] = useState<"A" | "B">("A");
  const [call, setCall] = useState<"Heads" | "Tails">("Heads");
  const [decision, setDecision] = useState<"bat" | "bowl">("bat");
  const [squads, setSquads] = useState<SquadState>({ A: [], B: [] });
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamCity, setNewTeamCity] = useState("");
  const [createFor, setCreateFor] = useState<"A" | "B">("A");
  const [tempNameA, setTempNameA] = useState("");
  const [tempNameB, setTempNameB] = useState("");
  const [commonPlayer, setCommonPlayer] = useState(false);
  const [lastManStanding, setLastManStanding] = useState(false);
  const [superOver, setSuperOver] = useState(false);
  const [wideRuns, setWideRuns] = useState(1);
  const [noBallRuns, setNoBallRuns] = useState(1);
  const [powerplayOverride, setPowerplayOverride] = useState(0);
  const [bowlerQuotaOverride, setBowlerQuotaOverride] = useState(0);
  const [houseNotes, setHouseNotes] = useState("");
  const [presetId, setPresetId] = useState("");
  const [venueKind, setVenueKind] = useState("");
  const [templateName, setTemplateName] = useState("");
  const applyGroundRule = (id: string) => {
    const rule = GROUND_RULES.find((r) => r.id === id);
    if (!rule) return;
    setHouseNotes((current) => current.split("; ").map((s) => s.trim()).filter(Boolean).includes(rule.note)
      ? current : [current.trim(), rule.note].filter(Boolean).join("; "));
    if (id === "wide-2") setWideRuns(2);
    if (id === "wide-1") setWideRuns(1);
    if (id === "nb-2") setNoBallRuns(2);
    if (id === "last-man") setLastManStanding(true);
    if (id === "common-player") setCommonPlayer(true);
    if (id === "super-over") setSuperOver(true);
    if (id === "powerplay-2") setPowerplayOverride(2);
    if (id === "no-powerplay") setPowerplayOverride(0);
    if (id === "box") { setVenueKind("Box / indoor"); setBallType("Tennis-ball"); }
    if (id === "rubber") setBallType("Rubber-ball");
    setError(`${rule.label} added to ground rules.`);
  };
  const applyTournamentRules = (id: string) => {
    const tournament = data.tournaments.find((t) => t.id === id);
    const preset = tournament?.rulePreset;
    setTournamentId(id);
    if (!preset) return;
    setPowerplayOverride(preset.powerplay ?? 0);
    setWideRuns(preset.wideRuns ?? 1);
    setNoBallRuns(preset.noBallRuns ?? 1);
    setBowlerQuotaOverride(preset.bowlerQuota ?? 0);
    setHouseNotes(`Tournament rules · powerplay ${preset.powerplay ?? "auto"} · ${preset.wideRuns ?? 1} run wide · ${preset.noBallRuns ?? 1} run no-ball${preset.dls ? " · DLS" : ""}`);
    setError("Tournament ground rules applied to this match.");
  };

  const applyPreset = (id: string) => {
    setPresetId(id);
    const p = GULLY_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setBallType(p.ballType);
    setVenueKind(p.venueKind);
    setCommonPlayer(p.commonPlayer);
    setLastManStanding(p.lastManStanding);
    setSuperOver(p.superOver);
    setWideRuns(p.wideRuns);
    setNoBallRuns(p.noBallRuns);
    setPowerplayOverride(p.powerplayOvers);
  };

  const teamA = data.teams.find((t) => t.id === teamAId);
  const teamB = data.teams.find((t) => t.id === teamBId);

  const activeCount = (side: "A" | "B") => squads[side].filter((p) => !p.substitute).length;
  const bowlerCount = (side: "A" | "B") => squads[side].filter((p) => !p.substitute && p.name).length;
  const allocA = useMemo(() => allocateOvers(overs, activeCount("A"), bowlerCount("A")), [overs, squads]);
  const allocB = useMemo(() => allocateOvers(overs, activeCount("B"), bowlerCount("B")), [overs, squads]);

  const loadSquad = (side: "A" | "B", teamId: string) => {
    const team = data.teams.find((t) => t.id === teamId);
    if (!team) return;
    const players = team.playerIds.map((id) => data.players.find((p) => p.id === id)).filter(Boolean);
    setSquads((s) => ({
      ...s,
      [side]: players.map((p, i) => ({
        playerId: p!.id, name: p!.name, captain: team.captainId === p!.id,
        wicketkeeper: p!.role === "Wicketkeeper" && i === 0,
      })),
    }));
  };

  interface TeamView { id: string; name: string; playerIds: string[]; captainId?: string }
  const makeTeamView = (side: "A" | "B"): TeamView | null => {
    const real = side === "A" ? teamA : teamB;
    if (real) return real;
    const name = (side === "A" ? tempNameA : tempNameB).trim();
    if (!name) return null;
    const used = new Set([...(teamA?.playerIds ?? []), ...(teamB?.playerIds ?? [])]);
    const pool = data.players.filter((p) => !used.has(p.id)).slice(0, 11);
    return { id: `temp-${side}`, name, playerIds: pool.map((p) => p.id), captainId: pool[0]?.id };
  };
  const loadTempSquad = (side: "A" | "B") => {
    if (side === "A" ? teamA : teamB) return;
    const view = makeTeamView(side);
    if (!view) return;
    setSquads((s) => ({
      ...s,
      [side]: view.playerIds.map((id, i) => {
        const p = data.players.find((x) => x.id === id)!;
        return { playerId: id, name: p.name, captain: view.captainId === id, wicketkeeper: p.role === "Wicketkeeper" && i === 0 };
      }),
    }));
  };

  const validate = (index: number): string => {
    if (index === 0) {
      if (!title.trim()) return "Enter a match title.";
      if (!date) return "Select a match date.";
      if (!time) return "Select a start time.";
      if (!venue.trim()) return "Enter a venue.";
      if (!region.trim()) return "Enter a broad region.";
      if (format === "Tournament" && !tournamentId) return "Select a tournament you created.";
      if (!Number.isInteger(overs) || overs < 1 || overs > 450) return "Overs must be between 1 and 450.";
      return "";
    }
    if (index === 1) {
      const ta = makeTeamView("A"), tb = makeTeamView("B");
      if (!ta || !tb) return "Select a team, create one below, or enter a temporary team name.";
      if (ta.id === tb.id || ta.name.toLowerCase() === tb.name.toLowerCase()) return "Teams must be different.";
      const idsA = new Set([...ta.playerIds, ...squads.A.map((p) => p.playerId).filter(Boolean) as string[]]);
      const idsB = new Set([...tb.playerIds, ...squads.B.map((p) => p.playerId).filter(Boolean) as string[]]);
      if (idsA.size < 2 || idsB.size < 2) return "Each team needs at least 2 players. Add them by number above.";
      return "";
    }
    if (index === 2) {
      if (activeCount("A") < 2 || activeCount("B") < 2) return "Select at least 2 active players per side.";
      if (!squads.A.some((p) => p.captain) || !squads.B.some((p) => p.captain)) return "Assign a captain for each side.";
      return "";
    }
    if (index === 3) {
      if (allocA.maxOversPerBowler < 1 || allocB.maxOversPerBowler < 1) return "Invalid over allocation.";
      return "";
    }
    if (index === 4) return tossResult ? "" : "Complete the coin toss.";
    return "";
  };

  const next = () => {
    const message = validate(step);
    if (message) { setError(message); return; }
    if (step === 1) { loadTempSquad("A"); loadTempSquad("B"); }
    setError("");
    setStep((s) => Math.min(5, s + 1));
  };

  const jump = (target: number) => {
    if (target <= step) { setStep(target); setError(""); return; }
    for (let i = step; i < target; i++) {
      const message = validate(i);
      if (message) { setStep(i); setError(message); return; }
    }
    setStep(target); setError("");
  };

  const buildConfig = (): MatchConfig => {
    const tossWinner: "A" | "B" = tossResult === call ? callingTeam : callingTeam === "A" ? "B" : "A";
    const tournament = data.tournaments.find((t) => t.id === tournamentId);
    return {
      title, format, date, time, venue, region,
      tournamentId: format === "Tournament" ? tournamentId : undefined,
      tournamentName: format === "Tournament" ? tournament?.name : undefined,
      overs, ballType,
      powerplayOvers: powerplayOverride > 0 ? Math.min(powerplayOverride, overs) : Math.min(allocA.powerplayOvers, allocB.powerplayOvers),
      maxOversPerBowler: bowlerQuotaOverride > 0 ? Math.min(bowlerQuotaOverride, allocA.maxOversPerBowler, allocB.maxOversPerBowler) : Math.min(allocA.maxOversPerBowler, allocB.maxOversPerBowler),
      commonPlayer, lastManStanding, superOver,
      wideRuns: Math.max(0, wideRuns), noBallRuns: Math.max(0, noBallRuns),
      houseRules: houseNotes.trim() || undefined,
      presetId: presetId || undefined, venueKind: venueKind || undefined,
      tossWinner, tossDecision: decision,
      teamA: { teamId: teamA?.id, name: teamA?.name ?? (tempNameA.trim() || "Team A"), players: squads.A.filter((p) => p.name) },
      teamB: { teamId: teamB?.id, name: teamB?.name ?? (tempNameB.trim() || "Team B"), players: squads.B.filter((p) => p.name) },
    };
  };

  const start = () => {
    const match = store.addMatch(buildConfig());
    navigate(`/matches/${match.id}/score`);
  };

  const startFromTemplate = (id: string) => {
    const t = data.templates.find((x) => x.id === id);
    if (!t) return;
    const match = store.addMatch({ ...t.config, date: t.config.date || date, time: t.config.time || time });
    navigate(`/matches/${match.id}/score`);
  };

  const loadTemplate = (id: string) => {
    const t = data.templates.find((x) => x.id === id);
    if (!t) return;
    const c = t.config;
    setTitle(c.title); setFormat(c.format); setDate(c.date); setTime(c.time); setVenue(c.venue); setRegion(c.region);
    setOvers(c.overs); setBallType(c.ballType); setCommonPlayer(!!c.commonPlayer); setLastManStanding(!!c.lastManStanding);
    setSuperOver(!!c.superOver); setWideRuns(c.wideRuns ?? 1); setNoBallRuns(c.noBallRuns ?? 1);
    setPowerplayOverride(c.powerplayOvers ?? 0); setBowlerQuotaOverride(c.maxOversPerBowler ?? 0); setHouseNotes(c.houseRules ?? ""); setPresetId(c.presetId ?? ""); setVenueKind(c.venueKind ?? "");
    setTeamAId(c.teamA.teamId ?? ""); setTeamBId(c.teamB.teamId ?? "");
    setSquads({ A: c.teamA.players.map((p) => ({ playerId: p.playerId, name: p.name })), B: c.teamB.players.map((p) => ({ playerId: p.playerId, name: p.name })) });
    setError("Template loaded — check teams and players before starting.");
  };

  const togglePlayer = (side: "A" | "B", playerId: string, name: string) => {
    setSquads((s) => {
      const exists = s[side].some((p) => p.playerId === playerId);
      return { ...s, [side]: exists ? s[side].filter((p) => p.playerId !== playerId) : [...s[side], { playerId, name }] };
    });
  };
  const updateSquadPlayer = (side: "A" | "B", playerId: string, key: keyof SquadPlayer, value: boolean) => {
    setSquads((s) => ({ ...s, [side]: s[side].map((p) => p.playerId === playerId ? { ...p, [key]: value } : p) }));
  };

  return (
    <>
      <button className="back-link" onClick={() => navigate("/")}><ArrowLeft size={14} /> Home</button>
      <div className="page-head">
        <div>
          <div className="eyebrow">Match setup</div>
          <h1 className="page-title">Create a match</h1>
          <p className="page-sub">Six short steps. Each step must be complete before you move on.</p>
        </div>
      </div>

      <div className="stepper">
        {STEPS.map((label, i) => (
          <button key={label} className={`step ${i === step ? "active" : ""} ${i < step ? "done" : ""}`} onClick={() => jump(i)}>
            <span>{i < step ? <Check size={13} /> : i + 1}</span>{label}
          </button>
        ))}
      </div>

      <div className="card card-pad" style={{ marginTop: 18, maxWidth: 860 }}>
        <div className="card-head"><h3 className="card-title">Step {step + 1} — {STEPS[step]}</h3><span className="badge">{step + 1} / 6</span></div>

        {step === 0 && (
          <div className="form-grid">
            <div className="field"><label>Match title *</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Sunday League Final" /></div>
            <div className="field"><label>Format *</label><select className="select" value={format} onChange={(e) => setFormat(e.target.value)}>{[...FORMATS, "Tournament"].map((f) => <option key={f}>{f}</option>)}</select></div>
            <div className="field"><label>Date *</label><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div className="field"><label>Start time *</label><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
            <div className="field"><label>Venue *</label><input className="input" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Ground or box name" /></div>
            <div className="field"><label>Region *</label><input className="input" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Broad area only" /></div>
            <div className="field" style={{ gridColumn: "1 / -1" }}><label>Gully / local cricket mode</label><select className="select" value={presetId} onChange={(e) => applyPreset(e.target.value)}>
              <option value="">Custom setup</option>
              {GULLY_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select><span className="hint">Preset fills ball type, powerplay, common player, last man standing, free hit and extra-run rules. You can still adjust anything below.</span></div>
            <div className="field"><label>Ball type</label><select className="select" value={ballType} onChange={(e) => setBallType(e.target.value)}><option>Tennis-ball</option><option>Rubber-ball</option><option>Leather-ball</option><option>Soft-ball</option></select></div>
            <div className="field"><label>Overs *</label><input className="input" type="number" min={1} max={450} value={overs} onChange={(e) => setOvers(Number(e.target.value))} /></div>
            <div className="field"><label>Powerplay overs (0 = auto)</label><input className="input" type="number" min={0} max={Math.max(1, overs)} value={powerplayOverride} onChange={(e) => setPowerplayOverride(Number(e.target.value))} /></div>
            <div className="field"><label>Wide counts as</label><select className="select" value={wideRuns} onChange={(e) => setWideRuns(Number(e.target.value))}>{[0, 1, 2].map((n) => <option key={n} value={n}>{n} run{n === 1 ? "" : "s"} + 1 penalty</option>)}</select></div>
            <div className="field"><label>No-ball counts as</label><select className="select" value={noBallRuns} onChange={(e) => setNoBallRuns(Number(e.target.value))}>{[0, 1, 2].map((n) => <option key={n} value={n}>{n} run{n === 1 ? "" : "s"} + 1 penalty</option>)}</select></div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>House rules</label>
              <div className="chip-row">
                <button className={`chip ${commonPlayer ? "active" : ""}`} onClick={() => setCommonPlayer((v) => !v)}>{commonPlayer ? "✓" : "○"} Common player</button>
                <button className={`chip ${lastManStanding ? "active" : ""}`} onClick={() => setLastManStanding((v) => !v)}>{lastManStanding ? "✓" : "○"} Last Man Standing</button>
                <button className={`chip ${superOver ? "active" : ""}`} onClick={() => setSuperOver((v) => !v)}>{superOver ? "✓" : "○"} Super Over on tie</button>
              </div>
              <span className="hint">Tap to toggle. Common player: add the same player to both squads below.</span>
              <div className="field" style={{ marginTop: 10 }}>
                <label>Custom ground rules — pick from common rules</label>
                <select className="select" value="" onChange={(e) => { if (e.target.value) applyGroundRule(e.target.value); }}>
                  <option value="">Add a ground rule…</option>
                  {GROUND_RULES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                </select>
                <span className="hint">Selected rules are applied above and written into the match's ground-rule notes. Free hit after a no-ball is always on.</span>
                {houseNotes && <p className="hint" style={{ marginTop: 6 }}><b>Ground rules:</b> {houseNotes}</p>}
              </div>
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>Match templates</label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <select className="select" style={{ maxWidth: 260 }} value="" onChange={(e) => { if (e.target.value) loadTemplate(e.target.value); }}>
                  <option value="">Load a saved setup…</option>
                  {data.templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <input className="input" style={{ maxWidth: 200 }} value={templateName} onChange={(e) => setTemplateName(e.target.value)} placeholder="Template name" />
                <button className="btn btn-ghost btn-sm" onClick={() => { store.saveTemplate(templateName || title, buildConfig()); setTemplateName(""); setError("Match setup saved as a template."); }}>Save setup</button>
                {data.templates.length > 0 && <span className="hint">{data.templates.length} saved · rename or delete below</span>}
              </div>
              <span className="hint">Saves teams, players, overs, rules, gully preset and ball type — start your weekly match in seconds.</span>
              {data.templates.length === 0 && <p className="hint" style={{ marginTop: 6 }}>No templates yet. Set up your usual match and tap <b>Save setup</b> — next week it's one tap.</p>}
              {data.templates.length > 0 && <div className="chip-row" style={{ marginTop: 8 }}>
                {data.templates.map((t) => <span key={t.id} className="chip" style={{ gap: 6 }}>
                  {t.name}
                  <button className="btn btn-primary btn-sm" style={{ padding: "2px 7px" }} onClick={() => startFromTemplate(t.id)}>Start</button>
                  <button className="btn btn-ghost btn-sm" style={{ padding: "2px 7px" }} onClick={() => { const name = window.prompt("Template name", t.name); if (name?.trim()) store.renameTemplate(t.id, name.trim()); }}>Rename</button>
                  <button className="btn btn-ghost btn-sm" style={{ padding: "2px 7px" }} onClick={() => store.deleteTemplate(t.id)}>Delete</button>
                </span>)}
              </div>}
            </div>
            {format === "Tournament" && (
              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <label>Tournament *</label>
                <select className="select" value={tournamentId} onChange={(e) => applyTournamentRules(e.target.value)}>
                  <option value="">Select a tournament you created</option>
                  {data.tournaments.map((t) => <option key={t.id} value={t.id}>{t.name} · {t.format}</option>)}
                </select>
                {data.tournaments.length === 0 && <span className="hint">Create one on the Tournaments page first — no tournaments are pre-seeded.</span>}
              </div>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="stack">
            <div className="form-grid">
              <div className="field"><label>Team A *</label><select className="select" value={teamAId} onChange={(e) => { setTeamAId(e.target.value); loadSquad("A", e.target.value); }}><option value="">Select or create below</option>{data.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select><span className="hint">{new Set([...(teamA?.playerIds ?? []), ...squads.A.map((p) => p.playerId).filter(Boolean) as string[]]).size} players added</span></div>
              <div className="field"><label>Team B *</label><select className="select" value={teamBId} onChange={(e) => { setTeamBId(e.target.value); loadSquad("B", e.target.value); }}><option value="">Select or create below</option>{data.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select><span className="hint">{new Set([...(teamB?.playerIds ?? []), ...squads.B.map((p) => p.playerId).filter(Boolean) as string[]]).size} players added</span></div>
            </div>
            <div className="grid-2">
              <PlayerLookup label="Add to Team A by number" onAdd={(name, id) => {
                setSquads((s) => ({ ...s, A: [...s.A, { playerId: id, name }] }));
                if (teamAId && id) store.addMember(teamAId, id);
              }} />
              <PlayerLookup label="Add to Team B by number" onAdd={(name, id) => {
                setSquads((s) => ({ ...s, B: [...s.B, { playerId: id, name }] }));
                if (teamBId && id) store.addMember(teamBId, id);
              }} />
            </div>
            <div className="inline-panel">
              <div className="card-title">Create a team here</div>
              <p className="hint">No teams yet? Create one without leaving the wizard. Unassigned players are added automatically.</p>
              <div className="form-grid">
                <div className="field"><label>Team name</label><input className="input" value={newTeamName} onChange={(e) => setNewTeamName(e.target.value)} placeholder="e.g. Weekend XI" /></div>
                <div className="field"><label>City</label><input className="input" value={newTeamCity} onChange={(e) => setNewTeamCity(e.target.value)} placeholder="Optional" /></div>
                <div className="field"><label>Create for</label><select className="select" value={createFor} onChange={(e) => setCreateFor(e.target.value as "A" | "B")}><option value="A">Team A</option><option value="B">Team B</option></select></div>
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => {
                if (!newTeamName.trim()) return setError("Enter a team name first.");
                const used = new Set(data.teams.flatMap((t) => t.playerIds));
                const pool = data.players.filter((p) => !used.has(p.id));
                const team = store.addTeam({ name: newTeamName.trim(), shortName: newTeamName.trim().slice(0, 3).toUpperCase(), city: newTeamCity.trim() || "—", privacy: "private" });
                pool.forEach((p) => store.addMember(team.id, p.id));
                if (createFor === "A") { setTeamAId(team.id); loadSquad("A", team.id); } else { setTeamBId(team.id); loadSquad("B", team.id); }
                setNewTeamName(""); setNewTeamCity(""); setError("");
              }}>Create & select team</button>
            </div>
            <div className="inline-panel">
              <div className="card-title">Or use a temporary team name</div>
              <div className="form-grid">
                <div className="field"><label>Team A temporary name</label><input className="input" value={tempNameA} onChange={(e) => setTempNameA(e.target.value)} placeholder="e.g. Street XI" /></div>
                <div className="field"><label>Team B temporary name</label><input className="input" value={tempNameB} onChange={(e) => setTempNameB(e.target.value)} placeholder="e.g. Park XI" /></div>
              </div>
              <p className="hint">Temporary sides borrow unassigned players from your player list for this match only.</p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid-2">
            {(["A", "B"] as const).map((side) => {
              const team = side === "A" ? teamA : teamB;
              return (
                <div key={side}>
                  <div className="card-title">{team?.name ?? `Team ${side}`} — Playing XI</div>
                  <p className="hint" style={{ marginBottom: 10 }}>{activeCount(side)} active players selected</p>
                  {(team?.playerIds ?? []).map((id) => {
                    const p = data.players.find((x) => x.id === id);
                    if (!p) return null;
                    const inSquad = squads[side].some((s) => s.playerId === id);
                    return (
                      <div className="list-row" key={id}>
                        <input type="checkbox" checked={inSquad} onChange={() => togglePlayer(side, id, p.name)} />
                        <div className="row-main"><div className="row-title">{p.name}</div><div className="row-sub">{p.role}</div></div>
                        {inSquad && (
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {(["captain", "wicketkeeper", "substitute"] as const).map((key) => (
                              <label key={key} style={{ fontSize: 10, display: "flex", gap: 3, alignItems: "center", textTransform: "capitalize" }}>
                                <input type="checkbox" checked={!!squads[side].find((s) => s.playerId === id)?.[key]} onChange={(e) => updateSquadPlayer(side, id, key, e.target.checked)} /> {key === "wicketkeeper" ? "WK" : key === "captain" ? "C" : "SUB"}
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

        {step === 3 && (
          <div className="stack">
            <div className="form-grid">
              <div className="field"><label>Total overs *</label><input className="input" type="number" min={1} max={450} value={overs} onChange={(e) => setOvers(Number(e.target.value))} /></div>
              <div className="field"><label>Max overs / bowler (auto)</label><input className="num input" value={Math.min(allocA.maxOversPerBowler, allocB.maxOversPerBowler)} readOnly /></div>
              <div className="field"><label>Powerplay overs (auto)</label><input className="num input" value={Math.min(allocA.powerplayOvers, allocB.powerplayOvers)} readOnly /></div>
              <div className="field"><label>Ball type</label><input className="input" value={ballType} readOnly /></div>
            </div>
            <div className="grid-2">
              {[{ label: teamA?.name ?? "Team A", alloc: allocA }, { label: teamB?.name ?? "Team B", alloc: allocB }].map(({ label, alloc }) => (
                <div className="stat-tile" key={label}>
                  <div className="stat-label">{label} balancer</div>
                  <div className="hint" style={{ marginTop: 8 }}>{alloc.activePlayers} players · {alloc.eligibleBowlers} bowlers</div>
                  <div className="hint" style={{ marginTop: 4 }}>{alloc.note}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="stack">
            <CoinToss3D teamA={teamA?.name ?? "Team A"} teamB={teamB?.name ?? "Team B"} onResult={setTossResult} />
            <div className="card card-pad" style={{ boxShadow: "none" }}>
              <div className="field">
                <label>Calling team (must match the toss call above)</label>
                <select className="select" value={callingTeam} onChange={(e) => setCallingTeam(e.target.value as "A" | "B")}><option value="A">{teamA?.name}</option><option value="B">{teamB?.name}</option></select>
              </div>
              <div className="field">
                <label>Call</label>
                <select className="select" value={call} onChange={(e) => setCall(e.target.value as "Heads" | "Tails")}><option>Heads</option><option>Tails</option></select>
              </div>
              <div className="field">
                <label>Choice at toss</label>
                <select className="select" value={decision} onChange={(e) => setDecision(e.target.value as "bat" | "bowl")}><option value="bat">Bat first</option><option value="bowl">Bowl first</option></select>
              </div>
              {tossResult && <p className="hint">Coin landed <b>{tossResult}</b>. {tossResult === call ? callingTeam === "A" ? teamA?.name : teamB?.name : callingTeam === "A" ? teamB?.name : teamA?.name} wins the toss.</p>}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="stack">
            <div className="stat-tiles">
              <div className="stat-tile"><div className="stat-label">Match</div><div className="row-title">{title}</div></div>
              <div className="stat-tile"><div className="stat-label">Format</div><div className="row-title">{format} · {overs} overs</div></div>
              <div className="stat-tile"><div className="stat-label">Venue</div><div className="row-title">{venue}</div></div>
              <div className="stat-tile"><div className="stat-label">Toss</div><div className="row-title">{tossWinnerLabel()} chose to {decision}</div></div>
            </div>
            <div className="grid-2">
              <div className="stat-tile"><div className="stat-label">{teamA?.name}</div><div className="hint">{squads.A.filter((p) => !p.substitute).length} in XI · {allocA.maxOversPerBowler} overs/bowler</div></div>
              <div className="stat-tile"><div className="stat-label">{teamB?.name}</div><div className="hint">{squads.B.filter((p) => !p.substitute).length} in XI · {allocB.maxOversPerBowler} overs/bowler</div></div>
            </div>
          </div>
        )}

        {error && <p className="error-text" style={{ marginTop: 16 }}>{error}</p>}

        <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
          {step > 0 && <button className="btn btn-ghost" onClick={() => { setStep(step - 1); setError(""); }}><ArrowLeft size={15} /> Back</button>}
          {step < 5
            ? <button className="btn btn-primary" onClick={next}>Next step <ArrowRight size={15} /></button>
            : <button className="btn btn-primary" onClick={start}><Play size={15} /> Start scoring</button>}
        </div>
      </div>
    </>
  );

  function tossWinnerLabel() {
    const winner = tossResult === call ? callingTeam : callingTeam === "A" ? "B" : "A";
    return winner === "A" ? teamA?.name : teamB?.name;
  }
}
