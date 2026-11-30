import { useState } from "react";
import { Save, UserPlus } from "lucide-react";
import { store, useRunovaData } from "@/data/store";
import { navigate } from "@/router";
import type { MatchResult } from "@/types";

const today = () => new Date().toISOString().slice(0, 10);
const toInt = (value: string) => (value.trim() === "" ? 0 : Number(value));
const validNonNegativeInt = (value: string) => {
  const n = toInt(value);
  return Number.isInteger(n) && n >= 0;
};

interface Props {
  preselectPlayerId?: string;
}

export function RecordPage({ preselectPlayerId }: Props) {
  const { players } = useRunovaData();
  const [playerId, setPlayerId] = useState(preselectPlayerId ?? players[0]?.id ?? "");
  const [matchTitle, setMatchTitle] = useState("");
  const [date, setDate] = useState(today());
  const [format, setFormat] = useState("T20");
  const [team, setTeam] = useState("");
  const [opponent, setOpponent] = useState("");
  const [result, setResult] = useState<MatchResult>("Won");

  const [runs, setRuns] = useState("");
  const [balls, setBalls] = useState("");
  const [fours, setFours] = useState("");
  const [sixes, setSixes] = useState("");
  const [notOut, setNotOut] = useState(false);

  const [bowlingBalls, setBowlingBalls] = useState("");
  const [runsConceded, setRunsConceded] = useState("");
  const [wickets, setWickets] = useState("");

  const [catches, setCatches] = useState("");
  const [runOuts, setRunOuts] = useState("");
  const [stumpings, setStumpings] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    if (!playerId) return setError("Select a player first. Add one on the Players page.");
    if (!matchTitle.trim()) return setError("Match title is required.");
    if (!date) return setError("Match date is required.");

    const numericFields = { runs, balls, fours, sixes, bowlingBalls, runsConceded, wickets, catches, runOuts, stumpings };
    if (Object.values(numericFields).some((v) => !validNonNegativeInt(v))) {
      return setError("All statistics must be whole numbers of zero or more.");
    }
    const bRuns = toInt(runs), bBalls = toInt(balls), wicketsNum = toInt(wickets);
    if (toInt(fours) * 4 + toInt(sixes) * 6 > bRuns) {
      return setError("Boundaries cannot total more than the runs scored.");
    }
    if (wicketsNum > toInt(bowlingBalls) && toInt(bowlingBalls) > 0) {
      return setError("Wickets cannot exceed balls bowled.");
    }

    store.addPerformance({
      playerId,
      matchTitle: matchTitle.trim(),
      date,
      format,
      team: team.trim(),
      opponent: opponent.trim(),
      result,
      batting: bBalls > 0 || bRuns > 0
        ? { runs: bRuns, balls: bBalls, fours: toInt(fours), sixes: toInt(sixes), notOut }
        : undefined,
      bowling: toInt(bowlingBalls) > 0
        ? { balls: toInt(bowlingBalls), runsConceded: toInt(runsConceded), wickets: wicketsNum }
        : undefined,
      fielding: toInt(catches) + toInt(runOuts) + toInt(stumpings) > 0
        ? { catches: toInt(catches), runOuts: toInt(runOuts), stumpings: toInt(stumpings) }
        : undefined,
    });

    setError("");
    setSaved(true);
    setMatchTitle("");
    setRuns(""); setBalls(""); setFours(""); setSixes(""); setNotOut(false);
    setBowlingBalls(""); setRunsConceded(""); setWickets("");
    setCatches(""); setRunOuts(""); setStumpings("");
  };

  if (players.length === 0) {
    return (
      <div className="card card-pad empty">
        <UserPlus size={30} />
        <h3>Add a player first</h3>
        <p>Performances belong to players. Create a player passport before recording a match.</p>
        <button className="btn btn-primary" onClick={() => navigate("/players")}>Go to players</button>
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Match record</div>
          <h1 className="page-title">Record performance</h1>
          <p className="page-sub">
            Enter the figures from a completed match. These become the authoritative records that
            drive career stats and gauges — nothing is generated.
          </p>
        </div>
      </div>

      <form className="card card-pad" onSubmit={submit}>
        <div className="card-head">
          <h3 className="card-title">Match details</h3>
        </div>
        <div className="form-grid">
          <div className="field">
            <label>Player *</label>
            <select className="select" value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
              {players.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.signUpNo}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Match title *</label>
            <input className="input" value={matchTitle} onChange={(e) => setMatchTitle(e.target.value)} placeholder="e.g. Sunday League Final" />
          </div>
          <div className="field">
            <label>Date *</label>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label>Format</label>
            <select className="select" value={format} onChange={(e) => setFormat(e.target.value)}>
              {["T10", "T20", "T25", "T30", "T40", "T50", "ODI", "Test", "Box", "Tennis-ball", "Custom"].map((f) => <option key={f}>{f}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Team</label>
            <input className="input" value={team} onChange={(e) => setTeam(e.target.value)} placeholder="Player's team" />
          </div>
          <div className="field">
            <label>Opposition</label>
            <input className="input" value={opponent} onChange={(e) => setOpponent(e.target.value)} placeholder="Opposing team" />
          </div>
          <div className="field">
            <label>Result</label>
            <select className="select" value={result} onChange={(e) => setResult(e.target.value as MatchResult)}>
              <option>Won</option><option>Lost</option><option>Tied</option><option>No result</option>
            </select>
          </div>
        </div>

        <div className="card-head" style={{ marginTop: 10 }}><h3 className="card-title">Batting</h3><span className="hint">Leave blank if they did not bat.</span></div>
        <div className="form-grid">
          <div className="field"><label>Runs</label><input className="input" inputMode="numeric" value={runs} onChange={(e) => setRuns(e.target.value)} /></div>
          <div className="field"><label>Balls faced</label><input className="input" inputMode="numeric" value={balls} onChange={(e) => setBalls(e.target.value)} /></div>
          <div className="field"><label>Fours</label><input className="input" inputMode="numeric" value={fours} onChange={(e) => setFours(e.target.value)} /></div>
          <div className="field"><label>Sixes</label><input className="input" inputMode="numeric" value={sixes} onChange={(e) => setSixes(e.target.value)} /></div>
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 8 }}>
          <input type="checkbox" checked={notOut} onChange={(e) => setNotOut(e.target.checked)} /> Not out
        </label>

        <div className="card-head" style={{ marginTop: 10 }}><h3 className="card-title">Bowling</h3><span className="hint">Enter balls bowled to record a spell.</span></div>
        <div className="form-grid">
          <div className="field"><label>Balls bowled</label><input className="input" inputMode="numeric" value={bowlingBalls} onChange={(e) => setBowlingBalls(e.target.value)} /></div>
          <div className="field"><label>Runs conceded</label><input className="input" inputMode="numeric" value={runsConceded} onChange={(e) => setRunsConceded(e.target.value)} /></div>
          <div className="field"><label>Wickets</label><input className="input" inputMode="numeric" value={wickets} onChange={(e) => setWickets(e.target.value)} /></div>
        </div>

        <div className="card-head" style={{ marginTop: 10 }}><h3 className="card-title">Fielding</h3></div>
        <div className="form-grid">
          <div className="field"><label>Catches</label><input className="input" inputMode="numeric" value={catches} onChange={(e) => setCatches(e.target.value)} /></div>
          <div className="field"><label>Run-outs</label><input className="input" inputMode="numeric" value={runOuts} onChange={(e) => setRunOuts(e.target.value)} /></div>
          <div className="field"><label>Stumpings</label><input className="input" inputMode="numeric" value={stumpings} onChange={(e) => setStumpings(e.target.value)} /></div>
        </div>

        {error && <p className="error-text">{error}</p>}
        {saved && <p className="hint" style={{ color: "#16a34a", fontWeight: 700 }}>Performance saved. Career stats and gauges updated.</p>}

        <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
          <button className="btn btn-primary" type="submit"><Save size={16} /> Save performance</button>
          <button className="btn btn-ghost" type="button" onClick={() => navigate("/matches")}>View matches</button>
        </div>
      </form>
    </>
  );
}
