import { useState } from "react";
import { BookOpen, ClipboardCheck, MapPin, MessageSquare, ShieldCheck, Sparkles } from "lucide-react";
import { useRunovaData } from "@/data/store";
import { QUIZ_CATEGORIES, QUIZ_QUESTIONS } from "@/domain/quizData";

const TABS = ["Grounds", "Umpire console", "Community", "Quiz", "Match-day checklist", "Laws tips"];

const LAWS = [
  { q: "How many legal balls make an over?", a: "Six legal deliveries. Wides and no-balls do not count." },
  { q: "Can a batter be out LBW on a no-ball?", a: "No — only run out, obstructing the field, hit wicket or timed out are possible dismissals on a free hit." },
  { q: "What is a maiden over?", a: "An over with no runs credited to the bowler, excluding byes and leg-byes." },
  { q: "Does a boundary off a no-ball count to the batter?", a: "Runs scored off the bat count to the batter; the no-ball itself is an extra." },
];


export function EcosystemPage() {
  const { matches, teams } = useRunovaData();
  const [tab, setTab] = useState(0);
  const [signals, setSignals] = useState<{ label: string; at: string }[]>([]);
  const [posts, setPosts] = useState<{ id: string; text: string; likes: number }[]>([]);
  const [postText, setPostText] = useState("");
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizCat, setQuizCat] = useState("All");
  const [score, setScore] = useState(0);
  const [checked, setChecked] = useState<string[]>([]);
  const [groundQuery, setGroundQuery] = useState("");

  const grounds = [...new Set(matches.map((m) => m.config.venue).filter(Boolean))]
    .map((name) => ({ name, matches: matches.filter((m) => m.config.venue === name).length }))
    .filter((g) => g.name.toLowerCase().includes(groundQuery.toLowerCase()));

  return (
    <>
      <div className="page-head"><div><div className="eyebrow">Cricket ecosystem</div><h1 className="page-title">Grounds, officials & community</h1><p className="page-sub">Tools around the match — built from your recorded data. No fabricated venues or officials.</p></div></div>
      <div className="card card-pad">
        <div className="tabbar">{TABS.map((t, i) => <button key={t} className={tab === i ? "active" : ""} onClick={() => setTab(i)}>{t}</button>)}</div>
        <div style={{ marginTop: 16 }}>
          {tab === 0 && <div>
            <div className="field"><label>Search grounds from your recorded matches</label><input className="input" value={groundQuery} onChange={(e) => setGroundQuery(e.target.value)} placeholder="Ground name" /></div>
            {grounds.length === 0 ? <p className="hint">No grounds recorded yet. Venues appear here when you record matches.</p> : grounds.map((g) => <div className="list-row" key={g.name}><MapPin size={16} color="var(--lime)" /><div className="row-main"><div className="row-title">{g.name}</div><div className="row-sub">{g.matches} recorded matches</div></div></div>)}
          </div>}
          {tab === 1 && <div>
            <p className="hint">Signal buttons log an umpire action with a timestamp. The scorer remains the authority on the match record.</p>
            <div className="control-grid">{["Four", "Six", "Wide", "No-ball", "Out"].map((s) => <button key={s} className="btn btn-ghost" onClick={() => setSignals((l) => [{ label: s, at: new Date().toLocaleTimeString() }, ...l])}>{s}</button>)}</div>
            {signals.map((s, i) => <div className="list-row" key={i}><div className="row-main"><div className="row-title">{s.label}</div><div className="row-sub num">{s.at}</div></div></div>)}
          </div>}
          {tab === 2 && <div>
            <div style={{ display: "flex", gap: 8 }}><input className="input" value={postText} onChange={(e) => setPostText(e.target.value)} placeholder="Share a cricket update…" /><button className="btn btn-primary" onClick={() => { if (postText.trim()) { setPosts((p) => [{ id: crypto.randomUUID(), text: postText.trim(), likes: 0 }, ...p]); setPostText(""); } }}>Post</button></div>
            {posts.length === 0 ? <p className="hint" style={{ marginTop: 12 }}>No posts yet. Share a result, milestone or story.</p> : posts.map((p) => <div className="list-row" key={p.id}><MessageSquare size={16} /><div className="row-main"><div className="row-title">{p.text}</div></div><button className="btn btn-ghost btn-sm" onClick={() => setPosts((list) => list.map((x) => x.id === p.id ? { ...x, likes: x.likes + 1 } : x))}>♥ {p.likes}</button></div>)}
          </div>}
          {tab === 3 && <div>
            <div className="field"><label>Category — {QUIZ_QUESTIONS.length} questions in the bank</label><select className="select" value={quizCat} onChange={(e) => { setQuizCat(e.target.value); setQuizIndex(0); setScore(0); }}><option>All</option>{QUIZ_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
            {(() => {
              const pool = quizCat === "All" ? QUIZ_QUESTIONS : QUIZ_QUESTIONS.filter((q) => q.cat === quizCat);
              const current = pool[quizIndex];
              return current ? <div>
                <p className="hint">Question {quizIndex + 1} of {pool.length} · {current.cat} · #{current.id}</p>
                <div className="card-title">{current.prompt}</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>{current.options.map((o, i) => <button key={`${o}-${i}`} className="btn btn-ghost" onClick={() => { if (i === current.answer) setScore((s) => s + 1); setQuizIndex((q) => q + 1); }}>{o}</button>)}</div>
              </div> : <div className="empty"><Sparkles size={30} /><h3>Quiz complete</h3><p className="num">Score {score} / {pool.length}</p><button className="btn btn-primary" onClick={() => { setQuizIndex(0); setScore(0); }}>Try again</button></div>;
            })()}
          </div>}
          {tab === 4 && <div>
            <p className="hint">Match-day essentials. Checked items stay in this browser only.</p>
            {["Kit and ID", "Water bottle", "Scorebook / phone charged", "Team announcement checked", "Ground directions shared"].map((item) => <label key={item} style={{ display: "flex", gap: 8, alignItems: "center", padding: "8px 0", fontSize: 14 }}><input type="checkbox" checked={checked.includes(item)} onChange={(e) => setChecked((c) => e.target.checked ? [...c, item] : c.filter((x) => x !== item))} /> {item}</label>)}
            <p className="hint num" style={{ marginTop: 8 }}>{checked.length} / 5 checked</p>
          </div>}
          {tab === 5 && <div>
            <BookOpen size={20} color="var(--lime)" />
            {LAWS.map((l) => <div key={l.q} style={{ padding: "12px 0", borderBottom: "1px solid var(--border)" }}><div className="row-title">{l.q}</div><p className="hint" style={{ marginTop: 4 }}>{l.a}</p></div>)}
            <p className="hint" style={{ marginTop: 10 }}><ShieldCheck size={12} style={{ verticalAlign: -2 }} /> Short explanations only — always refer to the official MCC Laws for disputes.</p>
          </div>}
        </div>
      </div>
      <p className="hint" style={{ marginTop: 12 }}><ClipboardCheck size={12} style={{ verticalAlign: -2 }} /> {teams.length} teams · {matches.length} matches recorded locally.</p>
    </>
  );
}
