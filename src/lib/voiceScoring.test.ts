import test from "node:test";
import assert from "node:assert/strict";
import { parseVoiceCommand } from "./voiceScoring.ts";

test("English voice commands parse", () => {
  assert.equal(parseVoiceCommand("four")?.runs, 4);
  assert.equal(parseVoiceCommand("wide")?.extras.wides, 1);
  const nb = parseVoiceCommand("no ball two runs");
  assert.equal(nb?.runs, 2);
  assert.equal(nb?.extras.noBalls, 1);
  assert.equal(parseVoiceCommand("wicket bowled")?.wicket, "bowled");
});

test("Hinglish and Devanagari commands parse", () => {
  assert.equal(parseVoiceCommand("chaar")?.runs, 4);
  assert.equal(parseVoiceCommand("चार")?.runs, 4);
  assert.equal(parseVoiceCommand("chhakka")?.runs, 6);
  assert.equal(parseVoiceCommand("viket bowled")?.wicket, "bowled");
  assert.equal(parseVoiceCommand("vaid")?.extras.wides, 1);
});

test("unrecognised speech returns null", () => {
  assert.equal(parseVoiceCommand("hello world"), null);
});
