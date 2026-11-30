import { api } from "@/lib/api";
import { deterministicMatchSummary } from "@/domain/insights";
import type { MatchConfig } from "@/types";
import type { MatchState } from "@/domain/scoringEngine";

/** AI runs through the server so the API key never reaches the browser. */
export async function aiText(prompt: string): Promise<string | null> {
  try {
    const result = await api.request<{ text: string }>("/ai/gemini", { method: "POST", body: { prompt } });
    return result.text || null;
  } catch { return null; }
}

export async function matchSummary(state: MatchState, config: MatchConfig): Promise<{ text: string; source: "gemini" | "grounded" }> {
  const grounded = deterministicMatchSummary(state, config);
  const generated = await aiText(
    `Write a crisp cricket match report using ONLY these verified figures. Do not invent facts.\n\n${grounded}`,
  );
  return generated
    ? { text: generated, source: "gemini" }
    : { text: grounded + "\n\n(Grounded report from recorded events — AI provider unavailable.)", source: "grounded" };
}
