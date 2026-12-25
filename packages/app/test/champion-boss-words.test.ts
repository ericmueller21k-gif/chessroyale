import { afterEach, describe, expect, it } from "vitest";
import "../src/characters/champions-all.ts";
import { DEFAULT_CHAMPION, CHAMPION_VOICES, isChampion, type ChampionId } from "../src/characters/champion-voices.ts";
import { hisHelper, setChampion } from "../src/champion-on.ts";
import { pickLine } from "../src/characters/boss-beats.ts";
import { BOSS_KITS } from "../src/characters/kits.ts";
import { RECLUSE_LINES } from "../src/characters/recluse-lines.ts";
import { HOLIDAY_SNOWMAN_KIT } from "../src/dungeon/holiday/abominable-snowman-kit.ts";
import { HOLIDAY_MINION_KITS } from "../src/dungeon/holiday/kits.ts";
import { HOLIDAY_SANTA_KIT } from "../src/dungeon/holiday/santa-kit.ts";

/** What the bosses call the champion in play (Eric, Dec 21; docs/decisions/2026-12-22-champion-words.md): only the God King is a king. */
const IDS = Object.keys(CHAMPION_VOICES).filter(isChampion);
afterEach(() => setChampion(DEFAULT_CHAMPION));
const KITS = Object.entries({ ...BOSS_KITS, ...HOLIDAY_MINION_KITS, ...HOLIDAY_SNOWMAN_KIT, ...HOLIDAY_SANTA_KIT }).filter(([, k]) => k.lines.kingAttack);

/** Every line a boss can say as it attacks: a Last Stand's (`laststand`, the champion) or a mate's (`mate`, the king piece). */
function said(id: ChampionId, kit: (typeof KITS)[number][1], who: "laststand" | "mate"): Set<string> {
  setChampion(id);
  return new Set(Array.from({ length: 80 }, (_, i) => pickLine(kit, "kingAttack", `${who}:${i}`)!));
}

describe("a boss attacking the champion in the Last Stand", () => {
  it("is every boss that says something as it does", () => expect(KITS.length).toBeGreaterThanOrEqual(15));
  for (const [name, kit] of KITS) {
    const all = kit.lines.kingAttack!;
    it(`${name}: the God King hears every line as it was, and so does the king piece at a mate, whoever is on`, () => {
      expect([...said(DEFAULT_CHAMPION, kit, "laststand")].sort()).toEqual([...all].sort());
      for (const id of IDS) expect([...said(id, kit, "mate")].sort(), id).toEqual([...all].sort());
    });
    it(`${name}: no other champion is called king or majesty (the God Queen may be majesty), and there are three different lines at least, none longer`, () => {
      const longest = Math.max(...all.map((l) => l.length));
      for (const id of IDS.filter((i) => i !== DEFAULT_CHAMPION)) {
        const lines = said(id, kit, "laststand");
        expect(lines.size, id).toBeGreaterThanOrEqual(3);
        for (const l of lines) {
          expect(l, id).not.toMatch(id === "god-queen" ? /\bking\b/i : /\b(king|majesty)\b/i);
          expect(l.length, l).toBeLessThanOrEqual(longest);
        }
      }
    });
  }
});

describe("the Hidden Boss about the champion at your side", () => {
  const lines: string[] = [...RECLUSE_LINES.mock, ...Object.values(RECLUSE_LINES.talk[1]).flat(), ...RECLUSE_LINES.engine];
  const about = (id: ChampionId) => (setChampion(id), lines.map(hisHelper).filter((l, i) => l !== lines[i]));
  it("the God King's lines are as written", () => expect(about("god-king")).toEqual([]));
  it("another's name him or her, and no other line changes, his real quotes among them", () => {
    expect(about("ninja")).toEqual([
      "Theory, engines, a Ninja. None of it is chess!",
      "You and your friend, picking my games apart together.",
      "A Ninja whispering moves. Is that chess?",
      "Geller, Keres, Petrosian... and now a Ninja!",
      "Go on, call your Ninja. Oh, that's right.",
    ]);
    expect(about("reina")).toEqual([
      "Theory, engines, Reina. None of it is chess!",
      "You keep looking over at her. Why?",
      "She's feeding you moves. Don't think I can't see it.",
      "You and your friend, picking my games apart together.",
      "Reina whispering moves. Is that chess?",
      "Geller, Keres, Petrosian... and now Reina!",
      "Go on, call Reina. Oh, that's right.",
    ]);
  });
  it("none calls another champion a king", () => {
    for (const id of IDS.filter((i) => i !== DEFAULT_CHAMPION)) for (const l of about(id)) expect(l, id).not.toMatch(/\bking\b|golden/i);
  });
});
