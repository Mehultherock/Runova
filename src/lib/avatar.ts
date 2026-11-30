import type { Player } from "@/types";

/** Deterministic placeholder avatar — not a photograph and not an AI-generated person. */
export function placeholderAvatar(player: Player): string {
  const initials = player.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
  const palette: Record<string, [string, string]> = {
    Batter: ["#0B1220", "#C7F000"], Bowler: ["#152238", "#38BDF8"],
    "All-rounder": ["#1e293b", "#F5B301"], Wicketkeeper: ["#111C30", "#A78BFA"],
  };
  const [bg, fg] = palette[player.role] ?? palette.Batter;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="${bg}"/><circle cx="64" cy="46" r="22" fill="${fg}" opacity="0.9"/><path d="M22 122 Q64 76 106 122 Z" fill="${fg}" opacity="0.9"/><text x="64" y="54" font-family="Arial" font-size="22" font-weight="800" text-anchor="middle" fill="${bg}">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
