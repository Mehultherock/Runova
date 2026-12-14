export interface VoiceCommand {
  runs: number;
  extras: { wides: number; noBalls: number; byes: number; legByes: number; penalty: number };
  wicket?: "bowled" | "caught" | "lbw" | "run out";
  label: string;
}

/** English + Hinglish + Devanagari aliases, normalised to English tokens. */
const HINDI_ALIASES: [RegExp, string][] = [
  [/चार|चारों|chaar|chaa r|char\b/gi, "four"],
  [/छक्का|chhakka|chhaka|chakka/gi, "six"],
  [/पाँच|पांच|paanch|panch/gi, "five"],
  [/तीन|teen\b/gi, "three"],
  [/दो|\bdo\b/gi, "two"],
  [/एक|\bek\b/gi, "one"],
  [/शून्य|shoonya|zero/gi, "zero"],
  [/विकेट|viket|vicket|wicket/gi, "wicket"],
  [/वाइड|वाइड\b|vaid|vyad/gi, "wide"],
  [/नो.?बॉल|no.?bal|noobal/gi, "no ball"],
  [/बाउंड्री|boundary/gi, "four"],
  [/कैच|kaught|caught/gi, "caught"],
  [/रन.?आउट|run out|ran out/gi, "run out"],
  [/बाउल्ड|bowled|boult/gi, "bowled"],
  [/बाई|bye/gi, "bye"],
  [/लेग.?बाई|leg bye|legbye/gi, "leg bye"],
];

const normalise = (s: string) => {
  let t = String(s ?? "").toLowerCase();
  for (const [pattern, replacement] of HINDI_ALIASES) t = t.replace(pattern, replacement);
  return t.replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
};

/** Deterministic command grammar. Always confirm before writing to the match record. */
export function parseVoiceCommand(transcript: string): VoiceCommand | null {
  const t = normalise(transcript);
  const extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 };
  let runs = 0;
  let wicket: VoiceCommand["wicket"];
  const words = t.split(" ");

  if (/\bwide\b/.test(t)) extras.wides = 1;
  if (/no\s*ball/.test(t)) extras.noBalls = 1;
  if (/\bbye\b/.test(t)) extras.byes = 1;
  if (/leg\s*bye/.test(t)) { extras.legByes = 1; extras.byes = 0; }
  if (/penalty/.test(t)) extras.penalty = 5;

  if (/\b(wicket|bowled|caught|lbw|run out)\b/.test(t)) {
    if (/caught/.test(t)) wicket = "caught";
    else if (/lbw/.test(t)) wicket = "lbw";
    else if (/run out/.test(t)) wicket = "run out";
    else wicket = "bowled";
  }
  const numberWord: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, zero: 0 };
  for (const w of words) {
    if (/^[0-6]$/.test(w)) runs = Number(w);
    else if (numberWord[w] !== undefined) runs = numberWord[w];
  }
  if (runs === 0 && !extras.wides && !extras.noBalls && !extras.byes && !extras.legByes && !extras.penalty && !wicket) return null;
  const label = [
    runs ? `${runs} run${runs === 1 ? "" : "s"}` : "",
    extras.wides ? "wide" : "", extras.noBalls ? "no-ball" : "", extras.byes ? "bye" : "",
    extras.legByes ? "leg-bye" : "", extras.penalty ? "penalty" : "", wicket ? `wicket (${wicket})` : "",
  ].filter(Boolean).join(" + ");
  return { runs, extras, wicket, label };
}

/** Short confirmation / error tone using Web Audio — no external audio files. */
export function playVoiceTone(kind: "ok" | "error") {
  try {
    const Ctx = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = kind === "ok" ? "sine" : "square";
    oscillator.frequency.setValueAtTime(kind === "ok" ? 880 : 220, ctx.currentTime);
    if (kind === "ok") oscillator.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.24);
    oscillator.onended = () => { void ctx.close(); };
  } catch { /* audio feedback is optional */ }
}

export function listenOnce(lang = "en-IN"): Promise<string> {
  return new Promise((resolve, reject) => {
    const SpeechRecognition = (window as unknown as {
      SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any;
    }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SpeechRecognition) return reject(new Error("Voice recognition is not supported in this browser."));
    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (e: any) => resolve(String(e.results[0][0].transcript ?? ""));
    recognition.onerror = (e: any) => reject(new Error(e.error || "Voice recognition failed."));
    recognition.start();
  });
}
