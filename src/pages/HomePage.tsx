import { useState } from "react";
import { Users, ClipboardList, Gauge as GaugeIcon, Zap, Search, Trophy } from "lucide-react";
import { QuickMatchModal } from "@/pages/QuickMatchModal";
import { StoryHome } from "@/components/StoryHome";
import { calculateCareerStats } from "@/domain/stats";
import { useRunovaData } from "@/data/store";
import { navigate } from "@/router";

export function HomePage() {
  const { players, performances, matches, tournaments } = useRunovaData();
  const [quickOpen, setQuickOpen] = useState(false);
  const [search, setSearch] = useState("");
  const results = search.trim() ? {
    matches: matches.filter((m) => {
      const q = search.toLowerCase();
      return m.config.title.toLowerCase().includes(q) || m.config.teamA.name.toLowerCase().includes(q)
        || m.config.teamB.name.toLowerCase().includes(q) || m.config.venue.toLowerCase().includes(q)
        || (m.config.tournamentId ?? "").toLowerCase().includes(q);
    }),
    players: players.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.signUpNo.toLowerCase().includes(search.toLowerCase())),
    tournaments: tournaments.filter((t) => t.name.toLowerCase().includes(search.toLowerCase())),
  } : null;
  const totals = players.reduce(
    (acc, player) => {
      const s = calculateCareerStats(player, performances);
      acc.matches += s.matches;
      acc.runs += s.batting.runs;
      acc.wickets += s.bowling.wickets;
      return acc;
    },
    { matches: 0, runs: 0, wickets: 0 },
  );

  return (
    <>
      <div className="card card-pad" style={{ marginBottom: 20 }}>
        <div className="field" style={{ marginBottom: 0 }}>
          <label><Search size={13} style={{ verticalAlign: -2 }} /> Global search — matches by team, venue or tournament ID</label>
          <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search matches, players, tournaments…" />
        </div>
        {results && <div style={{ marginTop: 12 }}>
          {results.matches.map((m) => <div className="list-row" key={m.id}><div className="avatar">M</div><div className="row-main"><div className="row-title">{m.config.title}</div><div className="row-sub">{m.config.date} · {m.config.teamA.name} vs {m.config.teamB.name} · {m.config.venue}</div></div><button className="btn btn-ghost btn-sm" onClick={() => navigate(`/matches/${m.id}`)}>Open</button></div>)}
          {results.players.map((p) => <div className="list-row" key={p.id}><div className="avatar">{p.name[0]}</div><div className="row-main"><div className="row-title">{p.name}</div><div className="row-sub num">{p.signUpNo}</div></div><button className="btn btn-ghost btn-sm" onClick={() => navigate(`/players/${p.id}`)}>Passport</button></div>)}
          {results.tournaments.map((t) => <div className="list-row" key={t.id}><Trophy size={15} /><div className="row-main"><div className="row-title">{t.name}</div></div><button className="btn btn-ghost btn-sm" onClick={() => navigate("/tournaments")}>Open</button></div>)}
          {!results.matches.length && !results.players.length && !results.tournaments.length && <p className="hint">No results.</p>}
        </div>}
      </div>

      <div className="chip-row" style={{ marginBottom: 16 }}><button className="chip" onClick={() => setQuickOpen(true)}><Zap size={13} /> Quick match</button><button className="chip" onClick={() => navigate("/more")}>More</button></div>
      <StoryHome />

      {players.length + totals.matches + totals.runs + totals.wickets > 0 && <div className="stat-tiles" style={{ marginBottom: 24 }}>
        {players.length > 0 && <div className="stat-tile"><div className="stat-label">Players</div><div className="stat-value num">{players.length}</div></div>}
        {totals.matches > 0 && <div className="stat-tile"><div className="stat-label">Performances</div><div className="stat-value num">{totals.matches}</div></div>}
        {totals.runs > 0 && <div className="stat-tile"><div className="stat-label">Runs recorded</div><div className="stat-value num">{totals.runs}</div></div>}
        {totals.wickets > 0 && <div className="stat-tile"><div className="stat-label">Wickets recorded</div><div className="stat-value num">{totals.wickets}</div></div>}
      </div>}

      <div className="grid-3">
        <div className="card card-pad">
          <Users size={20} color="var(--lime)" />
          <h3 className="card-title" style={{ marginTop: 10 }}>Player Passports</h3>
          <p className="hint">
            Every player gets a shareable profile with career stats, form and dynamic mini-stats
            gauges — built only from recorded data.
          </p>
        </div>
        <div className="card card-pad">
          <ClipboardList size={20} color="var(--lime)" />
          <h3 className="card-title" style={{ marginTop: 10 }}>Real match records</h3>
          <p className="hint">
            Performances you record feed averages and strike rates directly. Nothing is seeded or
            invented.
          </p>
        </div>
        <div className="card card-pad">
          <GaugeIcon size={20} color="var(--lime)" />
          <h3 className="card-title" style={{ marginTop: 10 }}>Understand form</h3>
          <p className="hint">
            Batting Average and Bowling Strike Rate update the moment a new performance is saved.
          </p>
        </div>
      </div>
      {quickOpen && <QuickMatchModal onClose={() => setQuickOpen(false)} />}
    </>
  );
}
