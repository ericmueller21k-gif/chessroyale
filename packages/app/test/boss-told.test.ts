import { afterEach, describe, expect, it, vi } from "vitest";
import { BOSS_POWERS } from "@chessroyale/core";
import { ladderWords, prizeWords } from "../src/carrot-race.ts";
import { RIFLE_STAGES } from "../src/characters/chandy.ts";
import { shorter } from "../src/dock-lines.ts";
import { heardAs } from "../src/i18n/index.ts";
import boss from "../src/i18n/boss/en.json";
import { REFUSED, REFUSED_OTHER, SAW_SWAP_LINE, STORM_LINES, STORM_SHORT, THROUGH } from "../src/refused.ts";
import { NO_RESULT_LINE } from "../src/screens/Recluse2.tsx";

/**
 * The boss battle's texts kept in English in the code and found by it (`told`): each has its key in i18n/boss, word for word, so a
 * reworded line fails here until its key is reworded too.
 */
const texts = Object.entries(boss as Record<string, string>);
const known = (text: string) => expect(heardAs("boss", text), `no words for "${text}" in i18n/boss`).toBe(text);

describe("the boss battle's texts found by their English", () => {
  afterEach(() => vi.restoreAllMocks());

  it("why a move was refused, his only move, the saw's and the storm's lines", () => {
    for (const line of [...Object.values(REFUSED), REFUSED_OTHER, ...Object.values(THROUGH), SAW_SWAP_LINE, ...Object.values(STORM_LINES), ...Object.values(STORM_SHORT), NO_RESULT_LINE]) known(line);
    const own = (part: string) => Object.fromEntries(texts.filter(([k]) => k.startsWith(`boss.${part}.`)).map(([k, v]) => [k.slice(part.length + 6), v]));
    expect(own("through")).toEqual(THROUGH);
    expect(own("refused")).toEqual({ ...REFUSED, barred: "{name} took that move back.", other: REFUSED_OTHER });
  });

  it("the carrots' prizes and Chandy's rifle, each a text of its own", () => {
    const all = texts.map(([, v]) => v);
    for (const row of BOSS_POWERS.carrotOdds) for (const x of row) expect(all).toContain(prizeWords(x.prize));
    for (let n = 0; n <= BOSS_POWERS.carrotCount; n++) expect(all).toContain(ladderWords(n));
    for (const part of RIFLE_STAGES) expect(all).toContain(part);
  });

  it("a line's short form in the dock has its own words, wherever it has one", () => {
    for (const [key, text] of texts) {
      const line = text.replace(/\{\w+\|([^|}]*)[^}]*\}/g, "$1").replace(/\{(\w+)\}/g, "$1");
      const short = shorter(line);
      if (short && !line.startsWith(short)) expect(heardAs("boss", short), `${key}: "${short}" has no words`).not.toBeNull();
    }
  });
});
