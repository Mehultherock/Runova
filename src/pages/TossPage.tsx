import { useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { flipFairCoin } from "@/domain/matchRules";
import { navigate } from "@/router";

type Side = "Heads" | "Tails";

export function TossPage() {
  const [call, setCall] = useState<Side | null>(null);
  const [flipping, setFlipping] = useState(false);
  const [result, setResult] = useState<Side | null>(null);
  const [counts, setCounts] = useState({ Heads: 0, Tails: 0 });
  const [history, setHistory] = useState<string[]>([]);

  const toss = () => {
    if (!call || flipping) return;
    setFlipping(true);
    setResult(null);
    const outcome = flipFairCoin();
    window.setTimeout(() => {
      setFlipping(false);
      setResult(outcome);
      setCounts((c) => ({ ...c, [outcome]: c[outcome] + 1 }));
      setHistory((h) => [`${outcome} · called ${call} — ${outcome === call ? "won" : "lost"}`, ...h].slice(0, 6));
    }, 1500);
  };

  const reset = () => { setCall(null); setResult(null); setHistory([]); setCounts({ Heads: 0, Tails: 0 }); };

  return (
    <div className="toss-page">
      <div className="toss-head">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate("/more")}><ArrowLeft size={14} /> More</button>
        <span className="badge badge-lime">Unbiased 50/50</span>
      </div>
      <h1 className="page-title">Coin toss</h1>
      <p className="page-sub">Pick heads or tails, then toss the coin. Every result uses your device's secure random source.</p>

      <div className="toss-stage">
        <div className="coin-stage" role="button" tabIndex={0} title="Tap to toss"
          onClick={toss} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") toss(); }}>
          <div className={`coin3d ${flipping ? "flipping" : ""} ${result === "Tails" ? "tails" : ""}`}>
            <div className="coin-face coin-front"><span>H</span><small>HEADS</small></div>
            <div className="coin-face coin-back"><span>T</span><small>TAILS</small></div>
          </div>
        </div>
        <div className="toss-copy">
          <div className="card-title">Choose your call</div>
          <div className="chip-row" style={{ margin: "12px 0" }}>
            {(["Heads", "Tails"] as const).map((side) => (
              <button key={side} className={`chip ${call === side ? "active" : ""}`} onClick={() => setCall(side)}>{side}</button>
            ))}
          </div>
          <button className="btn btn-primary" disabled={!call || flipping} onClick={toss}>
            {flipping ? "Tossing…" : "Toss the coin"}
          </button>
          <button className="btn btn-ghost" onClick={reset}><RotateCcw size={14} /> Reset</button>
          {result && <div className="toss-result">
            <b>{result}!</b> You called {call} — {result === call ? "you won the toss." : "you lost the toss."}
          </div>}
          {!call && <p className="hint" style={{ marginTop: 10 }}>Select Heads or Tails to enable the toss.</p>}
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 18 }}>
        <div className="card card-pad">
          <div className="card-title">This session</div>
          <div className="stat-tiles" style={{ marginTop: 12 }}>
            <div className="stat-tile"><div className="stat-label">Heads</div><div className="stat-value num">{counts.Heads}</div></div>
            <div className="stat-tile"><div className="stat-label">Tails</div><div className="stat-value num">{counts.Tails}</div></div>
          </div>
        </div>
        <div className="card card-pad">
          <div className="card-title">Recent tosses</div>
          {history.length === 0 ? <p className="hint" style={{ marginTop: 10 }}>No tosses yet.</p> : <div className="stack" style={{ marginTop: 10, gap: 6 }}>
            {history.map((h, i) => <div className="hint num" key={i}>{h}</div>)}
          </div>}
        </div>
      </div>
    </div>
  );
}
