// A silly champion never speaks English (Eric, Dec 21: the Baboon "doesn't actually use English just gibberish"; the Goose "just quacks, no
// words"): whatever is said into the God King's voice, his bubble gets one of his own lines, and a line that isn't his (a power tip's, a
// Freeze item's) is its subtitle. Every classic champion, the God King first, says it as it is. docs/decisions/2026-12-21-silly-subtitles.md.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POWER_TIPS, SPEECH } from "@chessroyale/core";
import { setChampion } from "../src/champion-on.ts";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, type ChampionId, type ChampionVoice } from "../src/characters/champion-voices.ts";
import { FREEZE_LINES } from "../src/components/dice-lines.ts";
import { KING_LINES, kingLine, kingLines, kingSay, kingVoice, resetKingSpeech, type KingCue } from "../src/godKing.ts";
import { TIPS, playTip } from "../src/power-tips.ts";
import { CRITICAL, bossVoice, holdMs, typeMs } from "../src/speech.tsx";

const T0 = 9_000_000;
const ids = Object.keys(CHAMPION_VOICES) as ChampionId[];
const of = (line: ChampionVoice["line"]) => ids.filter((id) => CHAMPION_VOICES[id].line === line);
/** The fixed English of the two callers that say a line of their own: the tips' answers and the Freeze item's. */
const FIXED = [...TIPS.flatMap((t) => t.lines.filter((l) => l.who === "king").map((l) => l.text)), ...FREEZE_LINES.king.map((l) => l.replace("{piece}", "bishop"))];

const ninja = CHAMPION_VOICES.ninja as { line: ChampionVoice["line"] };
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  resetKingSpeech();
  bossVoice.reset();
});
afterEach(() => {
  ninja.line = "classic";
  setChampion(DEFAULT_CHAMPION);
  vi.useRealTimers();
});

/** Every line that can reach his bubble, one at a time on a fresh voice, as it's up. */
function everyLine(id: ChampionId) {
  setChampion(id);
  const up: { asked: string; text: string; sub?: string; ms: number }[] = [];
  for (const [i, asked] of FIXED.entries()) {
    resetKingSpeech();
    kingVoice.sayKept(asked, `fixed-${i}`, CRITICAL, T0);
    const l = kingLine(T0)!;
    up.push({ asked, text: l.text, sub: l.sub, ms: l.until - l.at });
  }
  for (const cue of Object.keys(KING_LINES) as KingCue[])
    kingLines()[cue].forEach((_, i) => {
      resetKingSpeech();
      const asked = kingSay(cue, `${cue}-${i}`, T0, () => 0);
      if (!asked) return;
      const l = kingLine(T0)!;
      up.push({ asked, text: l.text, sub: l.sub, ms: l.until - l.at });
    });
  return up;
}

describe("a silly champion's bubble holds only his own lines", () => {
  /** The Ninja stands in as a silly champion, so this holds before the first of them is in the registry. */
  const silly = [...new Set<ChampionId>(["ninja", ...of("silly")])];
  it.each(silly)("%s: every line his own; one that isn't is his short noise's subtitle, up as long as its words take to read", (id) => {
    if (id === "ninja") ninja.line = "silly";
    expect(CHAMPION_VOICES[id].lines, "a silly champion has lines of his own").not.toBeNull();
    const own = new Set(Object.values(CHAMPION_VOICES[id].lines!).flat());
    const up = everyLine(id);
    expect(up.length).toBeGreaterThan(FIXED.length + 20);
    for (const l of up) {
      expect(own.has(l.text), l.text).toBe(true);
      expect(l.sub, l.asked).toBe(own.has(l.asked) ? undefined : l.asked);
      expect(l.ms, l.asked).toBe(holdMs(l.asked));
    }
    expect(up.filter((l) => l.sub).map((l) => l.sub)).toEqual(FIXED);
  });

  it.each(TIPS.map((t) => [t.boss, t] as const))("%s's tip: the boss's line as it is, then the noise with the God King's words under it, when his answer comes", (_, tip) => {
    ninja.line = "silly";
    setChampion("ninja");
    const [b, k] = [tip.lines[0]!.text, tip.lines[1]!.text];
    playTip(tip, `${tip.boss}:0:x`);
    expect(bossVoice.line()).toMatchObject({ text: b });
    expect(bossVoice.line()!.sub).toBeUndefined();
    vi.advanceTimersByTime(typeMs(b) + POWER_TIPS.replyMs + 50);
    expect(kingLine()!.sub).toBe(k);
    expect(CHAMPION_VOICES.ninja.lines!.goodMove).toContain(kingLine()!.text);
    // (Up to the end of the words' time, his other lines held through it.)
    vi.advanceTimersByTime(holdMs(k) - SPEECH.fadeMs - 100);
    expect(kingLine()!.sub).toBe(k);
    expect(kingSay("queenDanger", "q")).toBeNull();
  });
});

describe("every classic champion says each line as it is", () => {
  it("the God King is one", () => expect(of("classic")).toContain(DEFAULT_CHAMPION));
  it.each(of("classic"))("%s: the words unchanged, no subtitle, its own time", (id) => {
    for (const l of everyLine(id)) expect(l).toEqual({ asked: l.asked, text: l.asked, sub: undefined, ms: holdMs(l.asked) });
  });
});
