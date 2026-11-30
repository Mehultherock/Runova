import type { CareerStats } from "@/domain/stats";
import type { MatchState } from "@/domain/scoringEngine";
import type { MatchConfig } from "@/types";

const NAVY = "#0B1220";
const DEEP = "#152238";
const LIME = "#C7F000";
const SLATE = "#94A3B8";
const WHITE = "#FFFFFF";

function canvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 1080; c.height = 1350;
  return c;
}

function base(ctx: CanvasRenderingContext2D, title: string, subtitle: string) {
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = "rgba(199,240,0,0.07)";
  ctx.beginPath(); ctx.arc(950, 90, 260, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = LIME; ctx.fillRect(70, 76, 64, 64);
  ctx.fillStyle = NAVY; ctx.font = "800 44px Arial"; ctx.textAlign = "center";
  ctx.fillText("R", 102, 122);
  ctx.textAlign = "left";
  ctx.fillStyle = WHITE; ctx.font = "800 40px Arial"; ctx.fillText("RUNOVA", 152, 115);
  ctx.fillStyle = SLATE; ctx.font = "500 20px Arial"; ctx.fillText("EVERY BALL. COUNTED RIGHT.", 152, 143);
  ctx.fillStyle = WHITE; ctx.font = "800 62px Arial"; ctx.fillText(title, 70, 275);
  ctx.fillStyle = SLATE; ctx.font = "500 26px Arial"; ctx.fillText(subtitle, 70, 325);
  ctx.strokeStyle = "rgba(148,163,184,0.35)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(70, 360); ctx.lineTo(1010, 360); ctx.stroke();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 24); ctx.fill();
}

function footer(ctx: CanvasRenderingContext2D, line: string) {
  ctx.fillStyle = SLATE; ctx.font = "500 22px Arial"; ctx.textAlign = "center";
  ctx.fillText(line, 540, 1300);
  ctx.fillStyle = LIME; ctx.font = "800 26px Arial";
  ctx.fillText("runova.app", 540, 1260);
  ctx.textAlign = "left";
}

export function scorecardCard(config: MatchConfig, state: MatchState): string {
  const c = canvas(); const ctx = c.getContext("2d")!;
  base(ctx, config.title, `${config.format} · ${config.overs} overs · ${config.venue}`);
  const teams: [string, number, number][] = [
    [config.teamA.name, state.innings[0].runs, state.innings[0].wickets],
    [config.teamB.name, state.innings[1].runs, state.innings[1].wickets],
  ];
  teams.forEach(([name, runs, wickets], i) => {
    const y = 430 + i * 180;
    roundRect(ctx, 70, y, 940, 140, DEEP);
    ctx.fillStyle = WHITE; ctx.font = "800 42px Arial"; ctx.fillText(name, 105, y + 62);
    ctx.fillStyle = LIME; ctx.font = "800 60px Arial"; ctx.textAlign = "right";
    ctx.fillText(`${runs}/${wickets}`, 975, y + 82); ctx.textAlign = "left";
    ctx.fillStyle = SLATE; ctx.font = "500 22px Arial";
    ctx.fillText(`${Math.floor(state.innings[i].legalBalls / 6)}.${state.innings[i].legalBalls % 6} overs`, 105, y + 106);
  });
  const top = [...state.innings[0].batters, ...state.innings[1].batters].sort((a, b) => b.runs - a.runs)[0];
  const topBowl = [...state.innings[0].bowlers, ...state.innings[1].bowlers].sort((a, b) => b.wickets - a.wickets)[0];
  ctx.fillStyle = WHITE; ctx.font = "700 30px Arial"; ctx.fillText("Key performances", 70, 860);
  ctx.fillStyle = SLATE; ctx.font = "500 26px Arial";
  ctx.fillText(top ? `${top.name} — ${top.runs} (${top.balls})` : "No batting data", 70, 915);
  ctx.fillText(topBowl ? `${topBowl.name} — ${topBowl.wickets}/${topBowl.runs}` : "No bowling data", 70, 960);
  ctx.fillStyle = LIME; ctx.font = "800 34px Arial"; ctx.fillText(state.result ?? "Match in progress", 70, 1080);
  footer(ctx, "Full scorecard, ball-by-ball and analytics on RUNOVA");
  return c.toDataURL("image/png");
}

export function playerCardCard(name: string, signUpNo: string, stats: CareerStats): string {
  const c = canvas(); const ctx = c.getContext("2d")!;
  base(ctx, name, `Cricket passport · ${signUpNo}`);
  roundRect(ctx, 70, 420, 940, 230, DEEP);
  ctx.fillStyle = LIME; ctx.font = "800 120px Arial"; ctx.fillText(name.slice(0, 1).toUpperCase(), 110, 580);
  ctx.fillStyle = WHITE; ctx.font = "700 34px Arial"; ctx.fillText("Batting average", 290, 490);
  ctx.fillStyle = LIME; ctx.font = "800 76px Arial"; ctx.fillText(stats.batting.average === null ? "—" : stats.batting.average.toFixed(2), 290, 585);
  ctx.fillStyle = WHITE; ctx.font = "700 34px Arial"; ctx.fillText("Bowling strike rate", 640, 490);
  ctx.fillStyle = LIME; ctx.font = "800 76px Arial"; ctx.fillText(stats.bowling.strikeRate === null ? "—" : stats.bowling.strikeRate.toFixed(2), 640, 585);
  const items = [
    ["Matches", stats.matches], ["Runs", stats.batting.runs], ["Wickets", stats.bowling.wickets],
    ["Highest", stats.batting.highestScore], ["4s", stats.batting.fours], ["6s", stats.batting.sixes],
  ];
  items.forEach(([label, value], i) => {
    const x = 70 + (i % 3) * 320, y = 720 + Math.floor(i / 3) * 160;
    roundRect(ctx, x, y, 290, 130, DEEP);
    ctx.fillStyle = SLATE; ctx.font = "500 22px Arial"; ctx.fillText(String(label), x + 24, y + 45);
    ctx.fillStyle = WHITE; ctx.font = "800 46px Arial"; ctx.fillText(String(value), x + 24, y + 100);
  });
  footer(ctx, "Career stats computed from recorded matches only");
  return c.toDataURL("image/png");
}

export function motmCard(config: MatchConfig, state: MatchState): string | null {
  const allBatter = [...state.innings[0].batters, ...state.innings[1].batters];
  const allBowler = [...state.innings[0].bowlers, ...state.innings[1].bowlers];
  const best = allBatter.map((b) => ({ name: b.name, score: b.runs + b.fours * 2 + b.sixes * 3, label: `${b.runs} (${b.balls})` }))
    .concat(allBowler.map((b) => ({ name: b.name, score: b.wickets * 20, label: `${b.wickets}/${b.runs}` })))
    .sort((a, b) => b.score - a.score)[0];
  if (!best || best.score === 0) return null;
  const c = canvas(); const ctx = c.getContext("2d")!;
  base(ctx, "Player of the Match", config.title);
  roundRect(ctx, 70, 430, 940, 420, DEEP);
  ctx.fillStyle = LIME; ctx.font = "800 160px Arial"; ctx.textAlign = "center";
  ctx.fillText(best.name.slice(0, 1).toUpperCase(), 540, 620);
  ctx.fillStyle = WHITE; ctx.font = "800 64px Arial"; ctx.fillText(best.name, 540, 730);
  ctx.fillStyle = LIME; ctx.font = "700 40px Arial"; ctx.fillText(best.label, 540, 795);
  ctx.textAlign = "left";
  ctx.fillStyle = WHITE; ctx.font = "800 34px Arial"; ctx.fillText(state.result ?? "", 70, 960);
  footer(ctx, "Award based on recorded match performances");
  return c.toDataURL("image/png");
}

export function milestoneCard(name: string, milestone: string, detail: string): string {
  const c = canvas(); const ctx = c.getContext("2d")!;
  base(ctx, milestone, name);
  ctx.fillStyle = LIME; ctx.font = "800 180px Arial"; ctx.textAlign = "center";
  ctx.fillText("★", 540, 720);
  ctx.fillStyle = WHITE; ctx.font = "800 58px Arial"; ctx.fillText(name, 540, 850);
  ctx.fillStyle = SLATE; ctx.font = "500 32px Arial"; ctx.fillText(detail, 540, 920);
  ctx.textAlign = "left";
  footer(ctx, "Milestone verified from recorded match events");
  return c.toDataURL("image/png");
}

export async function shareImage(dataUrl: string, text: string): Promise<"shared" | "downloaded"> {
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], "runova-card.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: "RUNOVA", text });
    return "shared";
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "runova-card.png"; a.click();
  URL.revokeObjectURL(url);
  return "downloaded";
}

export function whatsappShareUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
