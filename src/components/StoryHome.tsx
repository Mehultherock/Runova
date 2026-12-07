import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight, BarChart3, CloudOff, Layers, MessageSquare, Play, ShieldCheck, Trophy, Zap,
} from "lucide-react";
import { useRunovaData } from "@/data/store";
import { usePosts } from "@/data/posts";
import { replayMatchEvents } from "@/domain/scoringEngine";
import { badgesFor } from "@/domain/badges";
import { calculateCareerStats } from "@/domain/stats";
import { navigate } from "@/router";

gsap.registerPlugin(ScrollTrigger);

const FEATURES = [
  { icon: Zap, title: "QuickScore", text: "Runs, extras and wickets in the fewest taps, with a full audit trail." },
  { icon: CloudOff, title: "OfflineCore", text: "Every delivery saved locally, synced safely when you are back online." },
  { icon: ShieldCheck, title: "TrustScore", text: "Undo and corrections are recorded events, never silent overwrites." },
  { icon: Trophy, title: "Tournaments", text: "Fixtures, points tables and NRR from completed matches." },
  { icon: BarChart3, title: "Intelligence", text: "Wagon wheels, trends and grounded AI reports from real data." },
  { icon: MessageSquare, title: "Community", text: "Results, milestones and posts that stay inside their audience." },
  { icon: Layers, title: "Passports", text: "Career records, badges and shareable profiles built from match events." },
  { icon: Play, title: "Broadcast", text: "Live overlays and recordings tied to the scoreboard." },
];

export function StoryHome() {
  const root = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const { players, matches, tournaments, performances } = useRunovaData();
  const { posts } = usePosts();
  const first = matches[0];
  const state = first ? replayMatchEvents(first.config, first.events) : null;
  const shots = matches.flatMap((m) => replayMatchEvents(m.config, m.events).innings[0].shots);
  const player = players[0];
  const stats = player ? calculateCareerStats(player, performances) : null;
  const badges = stats ? badgesFor(stats).filter((b) => b.unlocked) : [];
  const counts = [
    { label: "Matches", value: matches.length },
    { label: "Players", value: players.length },
    { label: "Runs", value: performances.reduce((s, p) => s + (p.batting?.runs ?? 0), 0) },
    { label: "Wickets", value: performances.reduce((s, p) => s + (p.bowling?.wickets ?? 0), 0) },
  ].filter((c) => c.value > 0);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        gsap.to(".story-ball", { yPercent: -140, rotate: 220, ease: "none", scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: 1 } });
        gsap.fromTo(".mask span", { yPercent: 115 }, { yPercent: 0, stagger: 0.12, duration: 0.8, ease: "power3.out", immediateRender: false });
        gsap.to(".glass-card.a", { yPercent: -60, ease: "none", scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: 1 } });
        gsap.to(".glass-card.b", { yPercent: 45, ease: "none", scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: 1 } });
        gsap.to(".glass-card.c", { yPercent: -25, ease: "none", scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: 1 } });
        gsap.utils.toArray<HTMLElement>(".section-head").forEach((el) => {
          gsap.fromTo(el, { opacity: 0, y: 40 }, { opacity: 1, y: 0, immediateRender: false, scrollTrigger: { trigger: el, start: "top 85%" } });
        });
        gsap.to(".hub-ring", { rotateY: 320, ease: "none", scrollTrigger: { trigger: "#hub", start: "top bottom", end: "bottom top", scrub: 1 } });
        gsap.to(".hub-ball", { rotate: 180, ease: "none", scrollTrigger: { trigger: "#hub", start: "top bottom", end: "bottom top", scrub: 1 } });
        gsap.fromTo(".queue-stack span", { opacity: 0, y: 40 }, { opacity: 1, y: 0, stagger: 0.12, immediateRender: false, scrollTrigger: { trigger: "#offline", start: "top 75%" } });
        gsap.fromTo(".domino", { rotateX: 70, opacity: 0 }, { rotateX: 0, opacity: 1, stagger: 0.08, immediateRender: false, scrollTrigger: { trigger: "#undo", start: "top 75%" } });
        gsap.fromTo(".feature-card", { opacity: 0, y: 55, rotateX: 12 }, { opacity: 1, y: 0, rotateX: 0, stagger: 0.06, immediateRender: false, scrollTrigger: { trigger: "#features", start: "top 75%" } });
        gsap.fromTo(".moment-card", { opacity: 0, x: 40 }, { opacity: 1, x: 0, stagger: 0.05, immediateRender: false, scrollTrigger: { trigger: "#moments", start: "top 80%" } });
        gsap.to(".figure-ball", { rotation: 380, yPercent: -80, ease: "none", scrollTrigger: { trigger: "#figures", start: "top bottom", end: "bottom top", scrub: 1 } });
        gsap.to(".figure-stumps", { yPercent: -45, rotate: -8, ease: "none", scrollTrigger: { trigger: "#figures", start: "top bottom", end: "bottom top", scrub: 1 } });
        gsap.to(".figure-trophy", { rotation: 25, scale: 1.12, ease: "none", scrollTrigger: { trigger: "#figures", start: "top bottom", end: "bottom top", scrub: 1 } });
        gsap.to(".marquee-track", { xPercent: -28, ease: "none", scrollTrigger: { trigger: "#figures", start: "top bottom", end: "bottom top", scrub: 1 } });
        gsap.utils.toArray<HTMLElement>(".story-image").forEach((el, i) => {
          gsap.fromTo(el, { yPercent: i % 2 ? 22 : -22, scale: 1.08 }, {
            yPercent: i % 2 ? -18 : 18, scale: 1, ease: "none",
            scrollTrigger: { trigger: "#grounds", start: "top bottom", end: "bottom top", scrub: 1 },
          });
        });
        gsap.fromTo(".ground-caption", { opacity: 0, y: 30 }, { opacity: 1, y: 0, stagger: 0.12, immediateRender: false, scrollTrigger: { trigger: "#grounds", start: "top 75%" } });
        gsap.fromTo(".stream-frame", { rotateY: -28, opacity: 0 }, { rotateY: 0, opacity: 1, immediateRender: false, scrollTrigger: { trigger: "#stream", start: "top 75%" } });
        gsap.fromTo(".bubble", { opacity: 0, x: 45 }, { opacity: 1, x: 0, stagger: 0.2, immediateRender: false, scrollTrigger: { trigger: "#stream", start: "top 70%" } });

        const tl = gsap.timeline({ scrollTrigger: { trigger: "#show", start: "top top", end: "+=250%", scrub: 1, pin: true } });
        tl.fromTo("#phone", { rotateY: -28, rotateX: 10, scale: 0.85 }, { rotateY: 14, rotateX: 0, scale: 1, ease: "none" })
          .to(".story-step.one", { opacity: 0, y: -30 })
          .fromTo(".story-step.two", { opacity: 0, y: 30 }, { opacity: 1, y: 0 }, "<")
          .to("#phone", { rotateY: -12, ease: "none" })
          .to(".story-step.two", { opacity: 0, y: -30 })
          .fromTo(".story-step.three", { opacity: 0, y: 30 }, { opacity: 1, y: 0 }, "<");

        gsap.fromTo(".story-ray", { strokeDashoffset: 300, opacity: 0 }, { strokeDashoffset: 0, opacity: 1, stagger: 0.08, duration: 0.5, immediateRender: false, scrollTrigger: { trigger: "#wagon", start: "top 70%" } });
        gsap.utils.toArray<HTMLElement>(".fly-card").forEach((el, i) => {
          gsap.fromTo(el, { opacity: 0, x: i % 2 ? 90 : -90, rotateY: i % 2 ? 22 : -22 }, { opacity: 1, x: 0, rotateY: 0, immediateRender: false, scrollTrigger: { trigger: "#centre", start: "top 75%" } });
        });
        gsap.fromTo(".bracket-line", { scaleX: 0, transformOrigin: "left" }, { scaleX: 1, stagger: 0.1, immediateRender: false, scrollTrigger: { trigger: "#tournaments", start: "top 70%" } });
        gsap.fromTo("#player-card-3d", { rotateY: 180, opacity: 0 }, { rotateY: 0, opacity: 1, immediateRender: false, scrollTrigger: { trigger: "#profile", start: "top 70%" } });
        gsap.fromTo(".badge-pop", { scale: 0 }, { scale: 1, stagger: 0.08, ease: "back.out(2)", immediateRender: false, scrollTrigger: { trigger: "#profile", start: "top 60%" } });
        gsap.fromTo(".sticker", { scale: 0.5, opacity: 0, rotation: -30 }, { scale: 1, opacity: 1, rotation: 0, stagger: 0.08, ease: "back.out(1.7)", immediateRender: false, scrollTrigger: { trigger: "#stickers", start: "top 75%" } });
        gsap.to(".sticker:nth-child(even)", { yPercent: -22, ease: "none", scrollTrigger: { trigger: "#stickers", start: "top bottom", end: "bottom top", scrub: 1 } });
        gsap.fromTo(".post-drift", { y: 70, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.12, immediateRender: false, scrollTrigger: { trigger: "#community", start: "top 80%" } });
        gsap.fromTo("#final-ball", { scale: 0.2, z: -500, opacity: 0.4 }, { scale: 1, z: 0, opacity: 1, ease: "none", scrollTrigger: { trigger: "#final", start: "top bottom", end: "center center", scrub: 1 } });
      });
      mm.add("(max-width: 767px), (prefers-reduced-motion: reduce)", () => {
        gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) => gsap.fromTo(el, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.4, immediateRender: false, scrollTrigger: { trigger: el, start: "top 88%" } }));
      });
      ScrollTrigger.create({
        start: 0, end: "max",
        onUpdate: (self) => { if (progress.current) gsap.set(progress.current, { scaleX: self.progress }); },
      });
      const ids = ["hero", "features", "hub", "moments", "offline", "undo", "grounds", "figures", "stickers", "show", "wagon", "centre", "tournaments", "profile", "stream", "community", "final"];
      ids.forEach((id, index) => {
        const dot = root.current?.querySelectorAll(".story-dots a")[index];
        const section = root.current?.querySelector(`#${id}`);
        if (!dot || !section) return;
        ScrollTrigger.create({ trigger: section, start: "top 55%", end: "bottom 45%", onToggle: (self) => dot.classList.toggle("active", self.isActive) });
      });
      gsap.utils.toArray<HTMLElement>(".magnetic").forEach((button) => {
        const move = (e: PointerEvent) => {
          const rect = button.getBoundingClientRect();
          gsap.to(button, { x: (e.clientX - rect.left - rect.width / 2) * 0.14, y: (e.clientY - rect.top - rect.height / 2) * 0.14, duration: 0.25 });
        };
        const leave = () => gsap.to(button, { x: 0, y: 0, duration: 0.4 });
        button.addEventListener("pointermove", move);
        button.addEventListener("pointerleave", leave);
      });
      const glow = cursor.current;
      if (glow && window.matchMedia("(pointer: fine)").matches) {
        const moveGlow = (e: PointerEvent) => gsap.to(glow, { x: e.clientX, y: e.clientY, duration: 0.6, opacity: 1 });
        window.addEventListener("pointermove", moveGlow);
      }
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <div className="story" ref={root}>
      <div className="story-progress" ref={progress} />
      <div className="story-cursor" ref={cursor} aria-hidden="true" />
      <nav className="story-dots" aria-label="Story sections">
        {["hero", "features", "hub", "moments", "offline", "undo", "grounds", "figures", "stickers", "show", "wagon", "centre", "tournaments", "profile", "stream", "community", "final"].map((id) => (
          <a key={id} href={`#${id}`} aria-label={id} />
        ))}
      </nav>

      <section className="story-section hero-story" id="hero">
        <div className="story-hero-copy">
          <span className="badge badge-lime">RUNOVA · LIVE CRICKET</span>
          <h1 className="mask"><span>EVERY BALL</span><span className="accent">COUNTS.</span></h1>
          <p>The scoring engine, player passports and tournament console for cricket that matters.</p>
          <div className="hero-actions">
            <button className="btn btn-primary magnetic" onClick={() => navigate("/create-match")}>Start Scoring <ArrowRight size={15} /></button>
            <button className="btn btn-ghost magnetic" onClick={() => navigate("/fixtures")}><Play size={14} /> Watch Live</button>
          </div>
        </div>
        <div className="story-ball" aria-hidden="true"><span className="seam" /></div>
        <div className="glass-card a reveal">
          <div className="stat-label">Live score</div>
          {state ? <div className="score-line"><span className="num">{state.innings[0].runs}/{state.innings[0].wickets}</span></div> : <div className="row-title">No live match</div>}
        </div>
        <div className="glass-card b reveal">
          <div className="stat-label">Wagon wheel</div>
          <div className="hint">{shots.length ? `${shots.length} shots recorded` : "No shots recorded yet"}</div>
        </div>
        <div className="glass-card c reveal">
          <div className="stat-label">Player passport</div>
          <div className="row-title">{player?.name ?? "No player yet"}</div>
          <div className="hint num">{player?.signUpNo ?? "Start scoring to create one"}</div>
        </div>
      </section>

      {counts.length > 0 && <section className="stats-strip">{counts.map((c) => <div key={c.label} className="stat-tile"><div className="stat-label">{c.label}</div><div className="stat-value num">{c.value}</div></div>)}</section>}

      <section className="story-section feature-section" id="features">
        <div className="section-head"><span className="eyebrow">Built for cricket</span><h2>One platform, every ball</h2><p className="page-sub">Scoring, records, tournaments and community — designed to work together.</p></div>
        <div className="feature-grid">{FEATURES.map(({ icon: Icon, title, text }) => <article className="feature-card reveal" key={title}><span className="more-icon"><Icon size={18} /></span><div className="row-title">{title}</div><p className="hint">{text}</p></article>)}</div>
      </section>

      <section className="story-section hub-section" id="hub">
        <div className="section-head"><span className="eyebrow">One platform</span><h2>Every ball, connected</h2><p className="page-sub">Illustration — the modules below orbit a single scoring record.</p></div>
        <div className="hub-stage" aria-hidden="true">
          <div className="hub-ball" />
          <div className="hub-ring">{["Scoring", "Streaming", "Tournaments", "Teams", "Community", "AI Coach"].map((t, i) => <span className="hub-tile" key={t} style={{ transform: `rotate(${i * 60}deg) translateZ(210px) rotate(${-i * 60}deg)` }}><i>{(i % 3) + 1}</i>{t}</span>)}</div>
        </div>
      </section>

      <section className="story-section" id="offline">
        <div className="section-head"><span className="eyebrow">OfflineCore</span><h2>Never lose a match</h2><p className="page-sub">Illustration — event packets queue on device and sync when the signal returns.</p></div>
        <div className="illustration-row">
          <div className="queue-stack"><span /><span /><span /><span /></div>
          <div className="flow-arrow">→</div>
          <div className="sync-cloud">☁<small>Synced</small></div>
        </div>
      </section>

      <section className="story-section" id="undo">
        <div className="section-head"><span className="eyebrow">TrustScore</span><h2>Correct without losing history</h2><p className="page-sub">Illustration — a delivery flips back and is re-recorded as an audited correction.</p></div>
        <div className="domino-row" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className={`domino ${i === 3 ? "wrong" : ""}`}><span>{i === 3 ? "W" : i + 1}</span></div>)}</div>
        <div className="chip-row" style={{ marginTop: 14 }}><span className="chip">Ctrl + Z</span><span className="chip">Correction event</span><span className="chip">Audit trail</span></div>
      </section>

      <section className="story-section" id="moments">
        <div className="section-head"><span className="eyebrow">Ball by ball</span><h2>Every moment recorded</h2></div>
        {state && state.innings[0].allBalls.length > 0 ? <div className="moment-strip">{state.innings[0].allBalls.slice(-14).map((b) => <div className="moment-card" key={b.seq}><span className="badge num">#{b.seq}</span><span className={`ball ${b.wicket ? "wicket" : b.runs === 6 ? "six" : b.runs === 4 ? "boundary" : ""}`}>{b.wicket ? "W" : b.runs}</span><span className="hint">{b.label}</span></div>)}</div> : <div className="empty"><Layers size={32} /><h3>No deliveries yet</h3><p>Score your first ball and the live event trail appears here.</p><button className="btn btn-primary" onClick={() => navigate("/create-match")}>Create a match</button></div>}
      </section>

      <section className="story-section pinned" id="show">
        <div className="story-copy">
          <div className="story-step one"><span className="eyebrow">QuickScore</span><h2>Score every ball</h2><p>Runs, extras and wickets in the fewest taps. Every delivery becomes an auditable event.</p></div>
          <div className="story-step two"><span className="eyebrow">OfflineCore</span><h2>Works offline</h2><p>Local event queue, safe recovery and sync when you are back online.</p></div>
          <div className="story-step three"><span className="eyebrow">TrustScore</span><h2>Undo and correct</h2><p>Corrections are appended, never silently overwritten.</p></div>
        </div>
        <div className="phone-wrap"><div className="phone" id="phone"><div className="phone-notch" /><div className="phone-screen">
          <div className="stat-label">LIVE · {first?.config.title ?? "No match"}</div>
          <div className="score-line"><span className="num">{state ? `${state.innings[0].runs}/${state.innings[0].wickets}` : "—"}</span><span className="overs">{state ? `${Math.floor(state.innings[0].legalBalls / 6)}.${state.innings[0].legalBalls % 6}` : "0.0"}</span></div>
          <div className="run-pad" style={{ gridTemplateColumns: "repeat(4,1fr)" }}>{[0, 1, 2, 3, 4, 6, "W", "WD"].map((n) => <button key={n} className="run-btn">{n}</button>)}</div>
        </div></div></div>
      </section>

      <section className="story-section" id="wagon">
        <div className="section-head"><span className="eyebrow">Ball by ball</span><h2>Wagon wheel that thinks</h2></div>
        <div className="story-wheel">
          <svg viewBox="0 0 260 260" className="story-wheel-svg"><circle cx="130" cy="130" r="110" fill="rgba(34,197,94,.08)" stroke="var(--border)" />{[72, 38].map((r) => <circle key={r} cx="130" cy="130" r={r} fill="none" stroke="var(--border)" strokeDasharray="4 4" />)}
            {shots.slice(0, 18).map((s, i) => { const rad = s.angle * Math.PI / 180; const r = s.depth === "deep" ? 106 : s.depth === "mid" ? 72 : 38; return <line key={i} className="story-ray" x1="130" y1="130" x2={130 + Math.cos(rad) * r} y2={130 + Math.sin(rad) * r} stroke={s.runs === 6 ? "var(--six)" : s.runs === 4 ? "var(--four)" : "#fff"} strokeWidth="3" />; })}
          </svg>
          <div>{shots.length === 0 ? <div className="empty"><h3>No shots yet</h3><p>Score a match with shot directions to see them here.</p><button className="btn btn-primary" onClick={() => navigate("/create-match")}>Start scoring</button></div> : <div className="grid-2"><div className="stat-tile"><div className="stat-label">Sixes</div><div className="stat-value num" style={{ color: "var(--six)" }}>{shots.filter((s) => s.runs === 6).length}</div></div><div className="stat-tile"><div className="stat-label">Fours</div><div className="stat-value num" style={{ color: "var(--four)" }}>{shots.filter((s) => s.runs === 4).length}</div></div></div>}</div>
        </div>
      </section>

      <section className="story-section grounds-section" id="grounds">
        <div className="section-head"><span className="eyebrow">The ground</span><h2>Where every ball happens</h2><p className="page-sub">Original RUNOVA illustrations — no real grounds, players or brands are depicted.</p></div>
        <div className="ground-grid">
          <figure className="ground-tile"><img className="story-image" src="/story-ground.svg" alt="Illustration of a cricket stadium at night under floodlights" width={1200} height={675} loading="lazy" /><figcaption className="ground-caption">Floodlights on. Every ball visible.</figcaption></figure>
          <figure className="ground-tile"><img className="story-image" src="/story-pitch.svg" alt="Illustration of a cricket pitch with crease lines and a red ball" width={1200} height={675} loading="lazy" /><figcaption className="ground-caption">Line, length and every delivery.</figcaption></figure>
          <figure className="ground-tile"><img className="story-image" src="/story-scoreboard.svg" alt="Illustration of a glowing cricket scoreboard" width={1200} height={675} loading="lazy" /><figcaption className="ground-caption">The score, live and clear.</figcaption></figure>
          <figure className="ground-tile"><img className="story-image" src="/story-trophy.svg" alt="Illustration of a cricket trophy" width={1200} height={675} loading="lazy" /><figcaption className="ground-caption">Records that last beyond the final.</figcaption></figure>
        </div>
      </section>

      <section className="story-section figures-section" id="figures">
        <div className="section-head"><span className="eyebrow">Made for the moment</span><h2>Figures that move with the game</h2></div>
        <div className="figure-stage" aria-hidden="true">
          <div className="figure-ball" />
          <div className="figure-stumps"><i /><i /><i /></div>
          <div className="figure-bat" />
          <div className="figure-trophy">★</div>
          <div className="figure-scorebug"><span className="stat-label">LIVE</span><span className="num">{state ? `${state.innings[0].runs}/${state.innings[0].wickets}` : "—"}</span></div>
        </div>
        <div className="story-marquee"><div className="marquee-track">{["FOUR", "SIX", "WICKET", "FREE HIT", "SUPER OVER", "PASSPORT", "NRR", "TRUSTSCORE", "FOUR", "SIX", "WICKET"].map((w, i) => <span key={i}>{w}</span>)}</div></div>
      </section>

      <section className="story-section stickers-section" id="stickers">
        <div className="section-head"><span className="eyebrow">Sticker pack</span><h2>Cricket moments, stickered</h2><p className="page-sub">Illustration — original RUNOVA sticker artwork, not match data.</p></div>
        <div className="sticker-wall" aria-hidden="true">
          {["six", "four", "wicket", "howzat", "duck", "gg"].map((id, i) => <img className="sticker" key={id} src={`/sticker-${id}.svg`} alt="" width={240} height={240} loading="lazy" style={{ transform: `rotate(${(i - 2.5) * 7}deg) translateZ(${i * 12}px)` }} />)}
        </div>
      </section>

      <section className="story-section" id="centre">
        <div className="section-head"><span className="eyebrow">Match Centre</span><h2>Every number has a source</h2></div>
        <div className="fly-grid">{matches.length === 0 ? <div className="card card-pad empty"><h3>No matches yet</h3><p>Complete a match to fill the Match Centre.</p><button className="btn btn-primary" onClick={() => navigate("/create-match")}>Create a match</button></div> : matches.slice(0, 4).map((m) => { const s = replayMatchEvents(m.config, m.events); return <article className="card card-pad fly-card" key={m.id}><div className="stat-label num">{m.config.date}</div><div className="row-title">{m.config.title}</div><div className="hint">{m.config.teamA.name} {s.innings[0].runs}/{s.innings[0].wickets} · {m.config.teamB.name} {s.innings[1].runs}/{s.innings[1].wickets}</div><button className="btn btn-ghost btn-sm" onClick={() => navigate(`/matches/${m.id}`)}>Open centre</button></article>; })}</div>
      </section>

      <section className="story-section" id="tournaments">
        <div className="section-head"><span className="eyebrow">Tournaments</span><h2>From first ball to final</h2></div>
        {tournaments.length === 0 ? <div className="empty"><h3>No tournaments yet</h3><p>Create one with the setup wizard.</p><button className="btn btn-primary" onClick={() => navigate("/tournaments")}>Create tournament</button></div> : <div className="bracket">{tournaments.slice(0, 4).map((t) => <div className="bracket-row" key={t.id}><span className="bracket-line" /><span>{t.name} · {t.format}</span></div>)}</div>}
      </section>

      <section className="story-section" id="profile">
        <div className="section-head"><span className="eyebrow">Player passport</span><h2>A career worth keeping</h2></div>
        {player ? <div className="story-player">
          <div className="player-card story-player-card" id="player-card-3d"><span className="avatar">{player.name.slice(0, 1)}</span><div><div className="row-title">{player.name}</div><div className="hint num">{player.signUpNo}</div></div></div>
          <div className="badge-cloud">{badges.length ? badges.slice(0, 8).map((b) => <span key={b.id} className="badge badge-lime badge-pop">★ {b.label}</span>) : <span className="hint">No badges unlocked yet. Score matches to earn them.</span>}</div>
        </div> : <div className="empty"><h3>No player yet</h3><p>Create a match and your passport appears automatically.</p><button className="btn btn-primary" onClick={() => navigate("/create-match")}>Start scoring</button></div>}
      </section>

      <section className="story-section" id="stream">
        <div className="section-head"><span className="eyebrow">Broadcast studio</span><h2>Your match, on air</h2></div>
        <div className="story-stream"><div className="stream-frame"><div className="scorebug"><div className="stat-label">Overlay</div><div className="row-title">Live scoreboard</div></div></div><div className="chat-bubbles"><div className="bubble">Ground overlay ready</div><div className="bubble">AI coach available</div></div></div>
      </section>

      <section className="story-section" id="community">
        <div className="section-head"><span className="eyebrow">Community</span><h2>Cricket people, together</h2></div>
        {posts.length === 0 ? <div className="empty"><h3>No posts yet</h3><p>Share a result from the Community feed.</p><button className="btn btn-primary" onClick={() => navigate("/community")}>Open community</button></div> : <div className="post-cloud">{posts.slice(0, 4).map((p) => <div className="card card-pad post-drift" key={p.id}><div className="row-title">{p.body}</div><div className="hint">{p.type}</div></div>)}</div>}
      </section>

      <section className="story-section final-story" id="final">
        <div className="final-ball" id="final-ball" aria-hidden="true" />
        <h2>Make every ball count.</h2>
        <div className="hero-actions"><button className="btn btn-primary magnetic" onClick={() => navigate("/create-match")}>Start Scoring</button><button className="btn btn-ghost magnetic" onClick={() => navigate("/fixtures")}>Watch Live</button></div>
      </section>
    </div>
  );
}
