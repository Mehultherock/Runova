export interface VoiceCommand {
  runs: number;
  extras: { wides: number; noBalls: number; byes: number; legByes: number; penalty: number };
  wicket?: "bowled" | "caught" | "lbw" | "run out";
  label: string;
}

const strip = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").trim();

/** Small deterministic command grammar. Always confirm before writing to the match record. */
export function parseVoiceCommand(transcript: string): VoiceCommand | null {
  const t = strip(transcript);
  const extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 };
  let runs = 0;
  let wicket: VoiceCommand["wicket"];
  const words = t.split(/\s+/);

  if (/\bwide\b/.test(t)) extras.wides = 1;
  if (/no\s*ball/.test(t)) extras.noBalls = 1;
  if (/\bbye\b/.test(t)) extras.byes = 1;
  if (/leg\s*bye/.test(t)) { extras.legByes = 1; extras.byes = 0; }
  if (/penalty/.test(t)) extras.penalty = 5;

  if (/\bwicket\b/.test(t)) {
    if (/\bcaught\b/.test(t)) wicket = "caught";
    else if (/\blbw\b/.test(t)) wicket = "lbw";
    else if (/run\s*out/.test(t)) wicket = "run out";
    else wicket = "bowled";
  }
  const numberWord: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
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
    recognition.onerror = (e: any) => reject(new Error(e.error || " Voice recognition failed."));
    recognition.start();
  });
}
