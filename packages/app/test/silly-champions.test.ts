// A silly champion never speaks English (Eric, Dec 21: the Baboon "doesn't actually use English just gibberish"; the Goose "just quacks, no
// words"): whatever is said into the God King's voice, his bubble gets one of his own lines or its opening. A line that teaches (`TEACHES`,
// a power tip's, a Freeze item's) has the God King's words as its subtitle; a reaction has none. Every classic champion, the God King
// first, says it as it is. How it fits on the screen: e2e/silly-fit.spec.ts. docs/decisions/2026-12-21-silly-subtitles.md.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POWER_TIPS, SPEECH } from "@chessroyale/core";
import { setChampion } from "../src/champion-on.ts";
import "../src/characters/champions-all.ts";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, onlyNoise, type ChampionId, type ChampionVoice } from "../src/characters/champion-voices.ts";
import { FREEZE_LINES } from "../src/components/dice-lines.ts";
import { KING_LINES, NOISE_CHARS, TEACHES, kingLine, kingLines, kingSay, kingVoice, resetKingSpeech, sillyNoises, type KingCue } from "../src/godKing.ts";
import { TIPS, playTip } from "../src/power-tips.ts";
import { CRITICAL, bossVoice, holdMs, typeMs } from "../src/speech.tsx";

const T0 = 9_000_000;
const ids = Object.keys(CHAMPION_VOICES) as ChampionId[];
const of = (line: ChampionVoice["line"]) => ids.filter((id) => CHAMPION_VOICES[id].line === line);
/** The fixed English of the two callers that say a line of their own: the tips' answers and the Freeze item's. */
const FIXED = [...TIPS.flatMap((t) => t.lines.filter((l) => l.who === "king").map((l) => l.text)), ...FREEZE_LINES.king.map((l) => l.replace("{piece}", "bishop"))];

/** The Ninja made a silly champion (`beSilly`), his lines noises, one of them longer than fits over a subtitle. */
const ninja = CHAMPION_VOICES.ninja as { line: ChampionVoice["line"]; lines: ChampionVoice["lines"] };
const his = ninja.lines;
function beSilly() {
  ninja.line = "silly";
  ninja.lines = Object.fromEntries(Object.keys(KING_LINES).map((cue) => [cue, [`Wah! ${cue}?`.slice(0, NOISE_CHARS), `Hoo! Hoo-hoo-hoo-hah ${cue}!`]])) as unknown as ChampionVoice["lines"];
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  resetKingSpeech();
  bossVoice.reset();
});
afterEach(() => {
  ninja.line = "classic";
  ninja.lines = his;
  setChampion(DEFAULT_CHAMPION);
  vi.useRealTimers();
});

/** Every line that can reach his bubble, one at a time on a fresh voice, as it's up. */
function everyLine(id: ChampionId) {
  setChampion(id);
  const up: { cue?: KingCue; asked: string; text: string; sub?: string; ms: number }[] = [];
  for (const [i, asked] of FIXED.entries()) {
    resetKingSpeech();
    kingVoice.sayKept(asked, `fixed-${i}`, CRITICAL, T0);
    const l = kingLine(T0)!;
    up.push({ asked, text: l.text, sub: l.sub, ms: l.until - l.at });
  }
  for (const cue of Object.keys(KING_LINES) as KingCue[])
    KING_LINES[cue].forEach((_, i, all) => {
      resetKingSpeech();
      const asked = kingSay(cue, `${cue}-${i}`, T0, () => i / all.length);
      if (!asked) return;
      const l = kingLine(T0)!;
      up.push({ cue, asked, text: l.text, sub: l.sub, ms: l.until - l.at });
    });
  return up;
}

describe("a silly champion's bubble holds only his own lines", () => {
  /** The Ninja stands in as a silly champion, so this holds before the first of them is in the registry. */
  const silly = [...new Set<ChampionId>(["ninja", ...ids.filter((id) => onlyNoise(CHAMPION_VOICES[id]))])];
  it.each(silly)("%s: every line his own; one that teaches is his short noise's subtitle, in the God King's words, up as long as they take to read", (id) => {
    if (id === "ninja") beSilly();
    const lines = CHAMPION_VOICES[id].lines!;
    expect(lines, "a silly champion has lines of his own").not.toBeNull();
    const up = everyLine(id);
    expect(up.length).toBeGreaterThan(FIXED.length + 60);
    for (const l of up) {
      if (l.cue && !TEACHES.has(l.cue)) expect(l, l.asked).toMatchObject({ text: l.asked, sub: undefined });
      else {
        expect(sillyNoises(lines, l.cue ?? "nudge"), l.asked).toContain(l.text);
        expect(l.sub).toBe(l.asked);
      }
      expect(l.cue ? (TEACHES.has(l.cue) ? KING_LINES : lines)[l.cue] : FIXED).toContain(l.asked);
      expect(l.ms, l.asked).toBe(holdMs(l.asked));
    }
    // (Every cue that teaches came up, but those a battle holds back at its start.)
    expect(new Set(up.filter((l) => l.sub).map((l) => l.cue)).size).toBeGreaterThan(TEACHES.size - 3);
  });

  it.each(silly)("%s: a noise short enough for one row for every line that teaches, the opening of one of his own", (id) => {
    if (id === "ninja") beSilly();
    const lines = CHAMPION_VOICES[id].lines!;
    for (const cue of TEACHES) {
      const noises = sillyNoises(lines, cue);
      expect(noises.length, cue).toBeGreaterThan(0);
      for (const n of noises) {
        expect(n.length, n).toBeLessThanOrEqual(NOISE_CHARS);
        expect(lines[cue].some((l) => l.startsWith(n)), n).toBe(true);
      }
    }
  });

  it.each(TIPS.map((t) => [t.boss, t] as const))("%s's tip: the boss's line as it is, then the noise with the God King's words under it, when his answer comes", (_, tip) => {
    beSilly();
    setChampion("ninja");
    const [b, k] = [tip.lines[0]!.text, tip.lines[1]!.text];
    playTip(tip, `${tip.boss}:0:x`);
    expect(bossVoice.line()).toMatchObject({ text: b });
    expect(bossVoice.line()!.sub).toBeUndefined();
    vi.advanceTimersByTime(typeMs(b) + POWER_TIPS.replyMs + 50);
    expect(kingLine()!.sub).toBe(k);
    expect(sillyNoises(CHAMPION_VOICES.ninja.lines!, "nudge")).toContain(kingLine()!.text);
    // (Up to the end of the words' time, his other lines held through it.)
    vi.advanceTimersByTime(holdMs(k) - SPEECH.fadeMs - 100);
    expect(kingLine()!.sub).toBe(k);
    expect(kingSay("queenDanger", "q")).toBeNull();
  });
});

/** What each cue that teaches has to tell the player, in the God King's words or a talking silly champion's. */
const SAYS: Partial<Record<KingCue, RegExp>> = {
  nudge: /tap me|need me|say/i, queenDanger: /queen/i, inCheck: /king/i, mateThreat: /mate|king/i,
  bossBlunder: /blunder|slip|trip|mistake|gift|present|reeling|wobbly/i, spent: /empty|spent|left|gone|every|out of/i, ballNo: /ball/i,
  foeIntro: /power|strong|faint|weak|your own moves/i, foeBlocked: /won't|can't|don't|nothing|right through/i,
  blizzard: /queen/i, blizzardKing: /king/i, blizzardOne: /one/i, thaw: /can move|can hop|stir|free|back|return/i,
  thawed: /ice|every piece|storm/i, showdown: /duel/i, fullMoon: /moon|power|strong/i, fireTile: /tile|square|ground|fire|hop off/i,
  dough: /dough|before it (rises|grows)/i, shotQueen: /queen/i, shotRook: /rook/i, rushAsk: /piece|board/i,
};
describe("a silly champion who talks (the Bunny) says his own lines, and never gets a subtitle", () => {
  const talks = ids.filter((id) => CHAMPION_VOICES[id].line === "silly" && !onlyNoise(CHAMPION_VOICES[id]));
  it("the Bunny is one", () => expect(talks).toContain("bunny"));
  it.each(talks)("%s: each line as it is, no subtitle, its own time", (id) => {
    for (const l of everyLine(id)) expect(l).toEqual({ cue: l.cue, asked: l.asked, text: l.asked, sub: undefined, ms: holdMs(l.asked) });
  });
  it.each([DEFAULT_CHAMPION, ...talks])("%s: every line that teaches tells the player what it's for", (id) => {
    const lines = CHAMPION_VOICES[id].lines ?? KING_LINES;
    for (const cue of TEACHES) {
      expect(lines[cue].length, cue).toBeGreaterThan(0);
      for (const l of lines[cue]) expect(l, cue).toMatch(SAYS[cue]!);
    }
  });
});

describe("every classic champion says each line as it is", () => {
  it("the God King is one", () => expect(of("classic")).toContain(DEFAULT_CHAMPION));
  it.each(of("classic"))("%s: the words unchanged, no subtitle, its own time", (id) => {
    for (const l of everyLine(id)) expect(l).toEqual({ cue: l.cue, asked: l.asked, text: l.asked, sub: undefined, ms: holdMs(l.asked) });
  });
});
