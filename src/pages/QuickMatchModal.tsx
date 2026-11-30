import { useMemo, useState } from "react";
import { ArrowRight, Check, Zap } from "lucide-react";
import { PlayerLookup } from "@/components/PlayerLookup";
import { CoinToss3D } from "@/components/CoinToss3D";
import { store } from "@/data/store";
import { navigate } from "@/router";
import type { SquadPlayer } from "@/types";

interface Props { onClose: () => void }
const STEPS = ["Teams", "Toss", "Playing roles", "Confirm"];

export function QuickMatchModal({ onClose }: Props) {
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("Quick Match");
  const [teamA, setTeamA] = useState("Team A");
  const [teamB, setTeamB] = useState("Team B");
  const [playersA, setPlayersA] = useState("");
  const [playersB, setPlayersB] = useState("");
  const [overs, setOvers] = useState(10);
  const [tossResult, setTossResult] = useState<"Heads" | "Tails" | null>(null);
  const [callingTeam, setCallingTeam] = useState<"A" | "B">("A");
  const [call, setCall] = useState<"Heads" | "Tails">("Heads");
  const [batFirst, setBatFirst] = useState<"A" | "B">("A");
  const [bowler, setBowler] = useState("");
  const [error, setError] = useState("");

  const parse = (text: string): SquadPlayer[] => text.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean).map((name, i) => ({ name: `${name} (unregistered)`, captain: i === 0 }));
  const squadA = useMemo(() => parse(playersA), [playersA]);
  const squadB = useMemo(() => parse(playersB), [playersB]);
  const tossWinner: "A" | "B" = tossResult === call ? callingTeam : callingTeam === "A" ? "B" : "A";
  const bowlingSide = batFirst === "A" ? squadB : squadA;

  const validateStep = (index: number): string => {
    if (index === 0) {
      if (!title.trim()) return "Enter a match title.";
      if (squadA.length < 2 || squadB.length < 2) return "Each team must have at least 2 players before continuing.";
      if (!Number.isInteger(overs) || overs < 1 || overs > 450) return "Overs must be between 1 and 450.";
      return "";
    }
    if (index === 1) return tossResult ? "" : "Complete the coin toss to continue.";
    if (index === 2) return bowler ? "" : "Choose the opening bowler.";
    return "";
  };
  const next = () => {
    const msg = validateStep(step);
    if (msg) return setError(msg);
    setError(""); setStep((s) => Math.min(3, s + 1));
  };

  const start = () => {
    if (!bowler || !tossResult) return setError("Complete the toss and select an opening bowler.");
    const match = store.addMatch({
      title: title.trim(), format: "Quick match", date: new Date().toISOString().slice(0, 10),
      time: new Date().toTimeString().slice(0, 5), venue: "Quick match", region: "—",
      overs, ballType: "Tennis-ball", powerplayOvers: Math.min(Math.floor(overs * 0.3), 15),
      maxOversPerBowler: Math.min(Math.ceil(overs / 5), Math.max(1, Math.max(squadA.length, squadB.length))),
      tossWinner, tossDecision: batFirst === tossWinner ? "bat" : "bowl",
      openingBowler: bowler,
      teamA: { name: teamA.trim() || "Team A", players: squadA },
      teamB: { name: teamB.trim() || "Team B", players: squadB },
    }, true);
    navigate(`/matches/${match.id}/score`);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="card-head"><h3 className="card-title">Quick match — no registration</h3><button className="btn btn-ghost btn-sm" onClick={onClose}>Close</button></div>
        <div className="stepper">{STEPS.map((label, i) => <button key={label} className={`step ${i === step ? "active" : ""} ${i < step ? "done" : ""}`} onClick={() => { if (i <= step) { setStep(i); setError(""); } }}><span>{i < step ? <Check size={12} /> : i + 1}</span>{label}</button>)}</div>

        <div style={{ marginTop: 16 }}>
          {step === 0 && (
            <>
              <p className="hint">Add at least 2 players per side. Names are stored as unregistered placeholders and can be claimed later.</p>
              <div className="form-grid">
                <div className="field"><label>Match title</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
                <div className="field"><label>Overs</label><input className="input" type="number" min={1} max={450} value={overs} onChange={(e) => setOvers(Number(e.target.value))} /></div>
                <div className="field"><label>Team A</label><input className="input" value={teamA} onChange={(e) => setTeamA(e.target.value)} /></div>
                <div className="field"><label>Team B</label><input className="input" value={teamB} onChange={(e) => setTeamB(e.target.value)} /></div>
              </div>
              <div className="grid-2">
                <div className="field"><label>{teamA} players ({squadA.length})</label><textarea className="textarea" value={playersA} onChange={(e) => setPlayersA(e.target.value)} placeholder={"Rahul\nImran\nVikram"} /></div>
                <div className="field"><label>{teamB} players ({squadB.length})</label><textarea className="textarea" value={playersB} onChange={(e) => setPlayersB(e.target.value)} placeholder={"Rohit\nKaran\nAmit"} /></div>
              </div>
              <div className="grid-2">
                <PlayerLookup label={`Add to ${teamA} by number`} onAdd={(name) => setPlayersA((v) => `${v}${v ? "\n" : ""}${name}`)} />
                <PlayerLookup label={`Add to ${teamB} by number`} onAdd={(name) => setPlayersB((v) => `${v}${v ? "\n" : ""}${name}`)} />
              </div>
            </>
          )}

          {step === 1 && (
            <div className="stack">
              <CoinToss3D teamA={teamA} teamB={teamB} onResult={setTossResult} />
              <div className="card-pad" style={{ boxShadow: "none", border: "1px solid var(--border)", borderRadius: 12 }}>
                <div className="field"><label>Calling team</label><select className="select" value={callingTeam} onChange={(e) => setCallingTeam(e.target.value as "A" | "B")}><option value="A">{teamA}</option><option value="B">{teamB}</option></select></div>
                <div className="field"><label>Call</label><select className="select" value={call} onChange={(e) => setCall(e.target.value as "Heads" | "Tails")}><option>Heads</option><option>Tails</option></select></div>
                <div className="field"><label>Who bats first?</label><select className="select" value={batFirst} onChange={(e) => setBatFirst(e.target.value as "A" | "B")}><option value="A">{teamA}</option><option value="B">{teamB}</option></select></div>
                {tossResult && <p className="hint">{tossWinner === "A" ? teamA : teamB} wins the toss. {batFirst === "A" ? teamA : teamB} will bat first.</p>}
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="field"><label>Opening bowler — {batFirst === "A" ? teamB : teamA} (mandatory)</label>
                <select className="select" value={bowler} onChange={(e) => setBowler(e.target.value)}>
                  <option value="">Select bowler…</option>
                  {bowlingSide.map((p, i) => <option key={i}>{p.name}</option>)}
                </select>
              </div>
              <p className="hint">After every over the scorer can change the bowler; quotas are enforced from the squad size.</p>
            </div>
          )}

          {step === 3 && (
            <div className="stat-tiles">
              <div className="stat-tile"><div className="stat-label">Match</div><div className="row-title">{title}</div></div>
              <div className="stat-tile"><div className="stat-label">Batting first</div><div className="row-title">{batFirst === "A" ? teamA : teamB}</div></div>
              <div className="stat-tile"><div className="stat-label">Opening bowler</div><div className="row-title">{bowler}</div></div>
              <div className="stat-tile"><div className="stat-label">Overs</div><div className="stat-value num">{overs}</div></div>
            </div>
          )}

          {error && <p className="error-text" style={{ marginTop: 12 }}>{error}</p>}
          <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
            {step > 0 && <button className="btn btn-ghost" onClick={() => { setStep(step - 1); setError(""); }}>Back</button>}
            {step < 3
              ? <button className="btn btn-primary" onClick={next}>Next <ArrowRight size={14} /></button>
              : <button className="btn btn-primary" onClick={start}><Zap size={15} /> Start quick match</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
