import { Award, ArrowLeft, Trophy } from "lucide-react";
import { matchAwards } from "@/domain/matchAwards";
import { badgesFor, hasHatTrick } from "@/domain/badges";
import { replayMatchEvents } from "@/domain/scoringEngine";
import { calculateCareerStats } from "@/domain/stats";
import { useRunovaData, userStore } from "@/data/store";
import { navigate } from "@/router";

interface Entry { title: string; detail: string; match: string; date: string; score?: number }

export function AwardsPage() {
  const data = useRunovaData();
  const viewer = userStore.get();
  const me = data.players.find((p) => p.signUpNo === viewer?.signUpNo);

  if (!me) {
    return <div className="card card-pad empty">
      <Award size={32} />
      <h3>No player linked</h3>
      <p>Link your player passport in My profile to see the awards you have earned.</p>
      <button className="btn btn-primary" onClick={() => navigate("/profile")}>Open my profile</button>
    </div>;
  }

  const own = data.performances.filter((p) => p.playerId === me.id);
  const stats = calculateCareerStats(me, own);
  const careerBadges = stats ? badgesFor(stats, hasHatTrick(me.name, data.matches)).filter((b) => b.unlocked) : [];

  const earned: Entry[] = [];
  data.matches.filter((m) => m.status === "completed").forEach((m) => {
    const a = matchAwards(replayMatchEvents(m.config, m.events), m.config, data.matches);
    const entries: { title: string; detail: string; score?: number }[] = [];
    if (a.playerOfMatch?.name === me.name) entries.push({ title: a.playerOfMatch.title, detail: a.playerOfMatch.detail, score: a.playerOfMatch.score });
    if (a.fighter?.name === me.name) entries.push({ title: a.fighter.title, detail: a.fighter.detail, score: a.fighter.score });
    a.starHeroes.filter((h) => h.name === me.name).forEach((h) => entries.push({ title: h.title, detail: h.detail, score: h.score }));
    a.unlockedBadges.filter((b) => b.name === me.name).forEach((b) => entries.push({ title: b.badge, detail: "Earned in this match" }));
    entries.forEach((e) => earned.push({ ...e, match: m.config.title, date: m.config.date }));
  });

  const groups = [...new Set(earned.map((e) => e.title))].map((title) => ({
    title, items: earned.filter((e) => e.title === title),
  }));

  return (
    <div className="awards-page">
      <div className="page-head">
        <div>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate("/more")}><ArrowLeft size={14} /> More</button>
          <div className="eyebrow" style={{ marginTop: 12 }}>{me.name} · <span className="num">{me.signUpNo}</span></div>
          <h1 className="page-title">Your awards</h1>
          <p className="page-sub">Only awards earned from your recorded matches and career statistics.</p>
        </div>
        <div className="stat-tile"><div className="stat-label">Total awards</div><div className="stat-value num">{earned.length + careerBadges.length}</div></div>
      </div>

      {careerBadges.length > 0 && <section className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="card-head"><h3 className="card-title">Career badges</h3><Trophy size={17} /></div>
        <div className="badge-cloud">{careerBadges.map((b) => <span className="badge badge-lime" key={b.id} title={b.description}>★ {b.label}</span>)}</div>
      </section>}

      {groups.length === 0 ? <div className="card card-pad empty">
        <Award size={32} />
        <h3>No match awards yet</h3>
        <p>Complete a match with your name in it and awards earned from real performances will appear here.</p>
        <button className="btn btn-primary" onClick={() => navigate("/create-match")}>Create a match</button>
      </div> : <div className="stack">
        {groups.map((g) => <section className="card card-pad" key={g.title}>
          <div className="card-head"><h3 className="card-title">{g.title}</h3><span className="badge badge-lime num">{g.items.length}</span></div>
          <div className="stack" style={{ gap: 8 }}>
            {g.items.map((item, i) => <div className="list-row" key={`${item.match}-${i}`}>
              <div className="row-main"><div className="row-title">{item.match}</div><div className="hint">{item.detail}</div></div>
              <span className="hint num">{item.date}</span>
              {item.score !== undefined && <span className="stat-value num" style={{ fontSize: 18 }}>{item.score.toFixed(1)}</span>}
            </div>)}
          </div>
        </section>)}
      </div>}
    </div>
  );
}
