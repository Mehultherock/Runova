import { useState } from "react";
import { flipFairCoin } from "@/domain/matchRules";

interface Props {
  onResult: (result: "Heads" | "Tails") => void;
  teamA: string;
  teamB: string;
}

export function CoinToss3D({ onResult, teamA, teamB }: Props) {
  const [callingTeam, setCallingTeam] = useState<"A" | "B">("A");
  const [call, setCall] = useState<"Heads" | "Tails">("Heads");
  const [flipping, setFlipping] = useState(false);
  const [result, setResult] = useState<"Heads" | "Tails" | null>(null);
  const [counts, setCounts] = useState({ Heads: 0, Tails: 0 });

  const flip = () => {
    if (flipping) return;
    setFlipping(true);
    setResult(null);
    const outcome = flipFairCoin();
    window.setTimeout(() => {
      setFlipping(false);
      setResult(outcome);
      setCounts((c) => ({ ...c, [outcome]: c[outcome] + 1 }));
      onResult(outcome);
    }, 1500);
  };

  const winner = result ? (result === call ? callingTeam : callingTeam === "A" ? "B" : "A") : null;

  return (
    <div className="card card-pad">
      <div className="card-head">
        <h3 className="card-title">Toss — 3D coin</h3>
        <span className="badge badge-lime">Unbiased 50/50</span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 26, flexWrap: "wrap" }}>
        <div className="coin-stage" onClick={flip} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") flip(); }} title="Tap to toss">
          <div className={`coin3d ${flipping ? "flipping" : ""} ${result === "Tails" ? "tails" : ""}`}>
            <div className="coin-face coin-front"><span>R</span><small>RUNOVA</small></div>
            <div className="coin-face coin-back"><span>✦</span><small>RUNOVA</small></div>
          </div>
        </div>

        <div style={{ minWidth: 240, flex: 1 }}>
          <div className="field">
            <label>Calling team</label>
            <select className="select" value={callingTeam} onChange={(e) => setCallingTeam(e.target.value as "A" | "B")}>
              <option value="A">{teamA || "Team A"}</option>
              <option value="B">{teamB || "Team B"}</option>
            </select>
          </div>
          <div className="field">
            <label>Call</label>
            <div style={{ display: "flex", gap: 8 }}>
              {(["Heads", "Tails"] as const).map((side) => (
                <button key={side} className={`btn ${call === side ? "btn-primary" : "btn-ghost"}`} onClick={() => setCall(side)}>{side}</button>
              ))}
            </div>
          </div>
          <button className="btn btn-dark" onClick={flip} disabled={flipping}>
            {flipping ? "Tossing…" : "Toss the coin"}
          </button>
          {result && (
            <div style={{ marginTop: 14, padding: 12, borderRadius: 10, background: "rgba(199,240,0,0.12)", border: "1px solid rgba(199,240,0,0.3)" }}>
              <b style={{ fontFamily: "var(--font-display)", fontSize: 18 }}>{result}!</b>{" "}
              <span style={{ fontSize: 13 }}>{winner === "A" ? teamA : winner === "B" ? teamB : "?"} wins the toss.</span>
            </div>
          )}
          <p className="hint" style={{ marginTop: 10 }}>
            Session flips — Heads: <b className="num">{counts.Heads}</b> · Tails: <b className="num">{counts.Tails}</b>
          </p>
        </div>
      </div>
    </div>
  );
}
