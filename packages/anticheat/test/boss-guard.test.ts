import { describe, expect, it } from "vitest";
import { FAIRPLAY, floorBossCount, floorStrength } from "@chessroyale/core";
import { atBanBar, bossCounts, bossVerdict, guardStrength, honestWinChance, looksHuman, oneIn, tailLog10, type BossBattle, type ReleaseInput } from "../src/index.ts";

/**
 * The boss results guard (Eric, Nov 29; FAIRPLAY.bosses; docs/decisions/2026-11-30-boss-results-guard.md) and the way out of the engine
 * pool (FAIRPLAY.release): pure rules, read by the server's schedule (server fairplay-bosses.ts) and the review page.
 */

const DAY = 86_400_000;
const s = FAIRPLAY.bosses;
const floor = (n: number, level: number, outcome: BossBattle["outcome"] = "won", moves: number | null = 40): BossBattle => ({ kind: "tower", at: n * 60_000, level, floor: n, outcome, moves });

describe("an honest player's chance against a boss", () => {
  it("is Elo's expected score plus the edge, held between minChance and maxChance", () => {
    expect(honestWinChance(1500, 1500 + s.edge)).toBeCloseTo(0.5, 6);
    expect(honestWinChance(2500, 700)).toBe(s.maxChance);
    expect(honestWinChance(800, 3190)).toBe(s.minChance);
    expect(honestWinChance(1500, 2300)).toBeLessThan(honestWinChance(1500, 2100));
  });

  it("the tail: exact for small cases, 0 for none, -Infinity past what a number holds", () => {
    expect(tailLog10([0.5, 0.5], 2)).toBeCloseTo(Math.log10(0.25), 9);
    expect(tailLog10([0.5, 0.5], 1)).toBeCloseTo(Math.log10(0.75), 9);
    expect(tailLog10([0.1, 0.2], 0)).toBe(0);
    expect(tailLog10([0.1], 2)).toBe(-Infinity);
    expect(tailLog10(Array(400).fill(0.01), 400)).toBe(-Infinity);
    expect(oneIn(-6.3)).toBe("1 in 1,995,262");
    expect(oneIn(-20.5)).toBe("1 in 10^20");
  });
});

describe("whose battles count", () => {
  it("Boss alone and tower floors played alone; never an online battle (the crowd's or the party's result); never without a level", () => {
    const at = 1;
    expect(bossCounts({ kind: "alone", at, level: 1600, outcome: "won", moves: 30 })).toBe(true);
    expect(bossCounts({ kind: "tower", at, level: 900, outcome: "lost", moves: 30 })).toBe(true);
    expect(bossCounts({ kind: "raid", at, level: 2000, outcome: "won", moves: 30, checked: 0, host: "me" })).toBe(false);
    expect(bossCounts({ kind: "party", at, level: 2000, outcome: "won", moves: 30, checked: 0, host: "me" })).toBe(false);
    expect(bossCounts({ kind: "alone", at, level: null, outcome: "won", moves: 30 })).toBe(false);
  });
});

describe("the verdict", () => {
  it("never flags a single game, however strong the boss", () => {
    const v = bossVerdict([floor(80, 2650)], 1200);
    expect(v.flag).toBe(false);
    expect(v.numbers.wins).toBe(1);
  });

  it("a climb to floor 50 (two lives spent) by a 1,500 player or stronger, or one with no online strength, isn't flagged: Maia's floors", () => {
    const climb = Array.from({ length: 50 }, (_, i) => floor(i + 1, floorStrength(i + 1, floorBossCount(i + 1)).rating, i === 17 || i === 33 ? "lost" : "won"));
    expect(climb.at(-1)!.level).toBe(1610); // (Floor 50 has two bosses: 1710 less 100 since Dec 10.)
    for (const strength of [null, 1500, 2000, 2400]) expect(bossVerdict(climb, strength).flag).toBe(false);
  });

  it("a perfect climb far above their strength: Stockfish's floors 51 to 75 won in a row by a 1,400 player", () => {
    const climb = Array.from({ length: 25 }, (_, i) => floor(51 + i, 1750 + 31 * i));
    const v = bossVerdict(climb, 1400);
    expect(v.flag).toBe(true);
    expect(v.reasons[0]).toMatch(/^won 25 of 25 boss battles with online strength 1,400; an honest player expects about [\d.]+: 1 in /);
    expect(v.reasons.at(-1)).toBe("strongest boss beaten 2,494; tower: floors won up to 75, 25 in a row without a loss");
    expect(v.numbers).toMatchObject({ battles: 25, wins: 25, topFloor: 75, floorRun: 25, unknown: false });
    // (The same climb by a player strong enough for it: nothing.)
    expect(bossVerdict(climb, 2500).flag).toBe(false);
  });

  it("a new account with no online games clearing high floors: weighed as unknownStrength", () => {
    const climb = Array.from({ length: 24 }, (_, i) => floor(76 + i, floorStrength(76 + i, floorBossCount(76 + i)).rating));
    const v = bossVerdict(climb, null);
    expect(v.flag).toBe(true);
    expect(v.numbers.unknown).toBe(true);
    expect(v.reasons[0]).toContain("no online strength (counted as 1,800)");
    // (Floors 60 to 79 won in a row with no online strength: not yet.)
    expect(bossVerdict(Array.from({ length: 20 }, (_, i) => floor(60 + i, floorStrength(60 + i, floorBossCount(60 + i)).rating)), null).flag).toBe(false);
  });

  it("Boss alone: Very hard (Maia 2500) beaten 8 times in 10 by a 1,000 player flags; 4 times in 10 doesn't", () => {
    const alone = (i: number, won: boolean): BossBattle => ({ kind: "alone", at: i, level: 2500, outcome: won ? "won" : "lost", moves: 45 });
    expect(bossVerdict(Array.from({ length: 10 }, (_, i) => alone(i, i < 8)), 1000).flag).toBe(true);
    expect(bossVerdict(Array.from({ length: 10 }, (_, i) => alone(i, i < 4)), 1000).flag).toBe(false);
  });

  it("wins too fast: quick wins against strong bosses flag even where the win count alone wouldn't", () => {
    // (Very hard (Maia 2500) beaten 6 times in 12 by a 900 player, each in 12 moves.)
    const battles = Array.from({ length: 12 }, (_, i): BossBattle => ({ kind: "alone", at: i, level: 2500, outcome: i < 6 ? "won" : "lost", moves: i < 6 ? 12 : 50 }));
    const v = bossVerdict(battles, 900);
    expect(v.numbers.tail).toBeGreaterThan(-s.tailBar);
    expect(v.flag).toBe(true);
    expect(v.reasons[0]).toMatch(/^6 wins in 15 moves or fewer against bosses they'd probably lose, with online strength 900: 1 in /);
    // (The same wins in 40 moves each: not quick, nothing.)
    expect(bossVerdict(battles.map((b) => ({ ...b, moves: 40 })), 900).flag).toBe(false);
  });

  it("quick wins count only against bosses an honest player that strong would probably lose (the review of #1088, S2)", () => {
    // (A 2,400 player beating Maia 1500 to 2500 quickly 40 times in 60: an honest chance of a win at least quickBelow each, so none counts.)
    const easy = Array.from({ length: 60 }, (_, i): BossBattle => ({ kind: "alone", at: i, level: 1500 + 250 * (i % 5), outcome: i % 3 ? "won" : "lost", moves: i % 3 ? 12 : 50 }));
    expect(easy.every((b) => honestWinChance(2400, b.level!) >= s.quickBelow)).toBe(true);
    const v = bossVerdict(easy, 2400);
    expect(v.numbers.quick).toBe(0);
    expect(v.flag).toBe(false);
    // (For a 900 player every one of these bosses but the 1,500s is a probable loss: those quick wins count, 32 of the 40.)
    expect(bossVerdict(easy, 900).numbers.quick).toBe(easy.filter((b) => b.outcome === "won" && honestWinChance(900, b.level!) < s.quickBelow).length);
    expect(bossVerdict(easy, 900).numbers.quick).toBe(32);
  });

  it("a thin online strength (fewer than solidMatches judged matches, no 1 v 1 rating) counts thinMargin above it, up to unknownStrength (S3, SF1)", () => {
    expect(guardStrength([])).toEqual({ strength: s.unknownStrength, unknown: true, thin: false });
    expect(s.thinMargin).toBe(400);
    expect(guardStrength([{ strength: 1200, solid: false }])).toEqual({ strength: 1600, unknown: false, thin: true });
    expect(guardStrength([{ strength: 900, solid: false }])).toEqual({ strength: 1300, unknown: false, thin: true });
    expect(guardStrength([{ strength: 1500, solid: false }])).toEqual({ strength: s.unknownStrength, unknown: false, thin: true });
    expect(guardStrength([{ strength: 1200, solid: true }])).toEqual({ strength: 1200, unknown: false, thin: false });
    expect(guardStrength([{ strength: 2100, solid: false }])).toEqual({ strength: 2100, unknown: false, thin: false });
    // (The most generous known; one solid switches the stand-in off: a solid 1,200 is what they are, whatever thin reading is beside it.)
    expect(guardStrength([{ strength: 1200, solid: false }, { strength: 1900, solid: true }])).toMatchObject({ strength: 1900, thin: false });
    expect(guardStrength([{ strength: 1100, solid: false }, { strength: 1200, solid: true }])).toMatchObject({ strength: 1200, thin: false });
    expect(guardStrength([{ strength: 1500, solid: false }, { strength: 1200, solid: true }])).toMatchObject({ strength: 1500, thin: false });
    // Stockfish's floors 51 to 75 won in a row: improbable for a solid 1,400, not for a thin one (counted as 1,800).
    const climb = Array.from({ length: 25 }, (_, i) => floor(51 + i, 1750 + 31 * i));
    expect(bossVerdict(climb, [{ strength: 1400, solid: true }]).flag).toBe(true);
    const thin = bossVerdict(climb, [{ strength: 1400, solid: false }]);
    expect(thin.flag).toBe(false);
    expect(thin.numbers).toMatchObject({ strength: s.unknownStrength, thin: true, unknown: false });
    // (Floors 76 to 99 too: flagged, and the reason says the strength was thin, and what it read.)
    const top = Array.from({ length: 24 }, (_, i) => floor(76 + i, floorStrength(76 + i, floorBossCount(76 + i)).rating));
    expect(bossVerdict(top, [{ strength: 1400, solid: false }]).reasons[0]).toContain("with an online strength of 1,400 from few matches (counted as 1,800)");
    // The delta review's failing case (SF1): two online matches at about 1,200, then an engine on Boss alone's Very hard, 19 wins in 20.
    // Counted as 1,600 it's flagged; counted as 1,800 (no online strength, or the rule before), it wasn't.
    const veryHard = Array.from({ length: 20 }, (_, i): BossBattle => ({ kind: "alone", at: i, level: 2500, outcome: i < 19 ? "won" : "lost", moves: 45 }));
    const two = bossVerdict(veryHard, [{ strength: 1200, solid: false }]);
    expect(two).toMatchObject({ flag: true, numbers: { strength: 1600, thin: true } });
    expect(two.reasons[0]).toMatch(/^won 19 of 20 boss battles with an online strength of 1,200 from few matches \(counted as 1,600\)/);
    expect(bossVerdict(veryHard, null).flag).toBe(false);
    expect(bossVerdict(veryHard, [{ strength: 1200, solid: false }], { ...s, thinMargin: Infinity }).flag).toBe(false);
  });

  it("a floor won with a tower item's piece (`item`) still counts as a win and in the run, but never as the strongest boss beaten or the highest floor won (the review of #1283)", () => {
    const climb = Array.from({ length: 25 }, (_, i) => floor(51 + i, floorStrength(51 + i, floorBossCount(51 + i)).rating));
    const helped = climb.map((b) => (b.floor! > 70 ? { ...b, item: "comeback-knight" } : b));
    const plain = bossVerdict(climb, 1400);
    const v = bossVerdict(helped, 1400);
    const alone = Math.max(...climb.filter((b) => b.floor! <= 70).map((b) => b.level!));
    expect(alone).toBeLessThan(plain.numbers.topLevel!);
    expect(v.numbers).toMatchObject({ battles: 25, wins: 25, floorRun: 25, topFloor: 70, topLevel: alone, helped: 5 });
    // (The item is the device's report, so its wins still count in the tail: the delta review of #1283.)
    expect(v.numbers.tail).toBe(plain.numbers.tail);
    expect(v.flag).toBe(plain.flag);
    expect(v.reasons.at(-1)).toBe(`strongest boss beaten ${alone.toLocaleString("en-US")}; tower: floors won up to 70, 25 in a row without a loss; 5 wins with a tower item left out of these`);
    expect(plain.numbers.helped).toBe(0);
    expect(plain.reasons.at(-1)).not.toContain("tower item");
    // (Every floor helped: none to name.)
    expect(bossVerdict(climb.map((b) => ({ ...b, item: "extra-pawn" })), 1400).numbers).toMatchObject({ topFloor: null, topLevel: null, helped: 25 });
  });

  it("online battles never flag, hosted unchecked or not", () => {
    const raid = Array.from({ length: 10 }, (_, i): BossBattle => ({ kind: "party", at: i, level: 3000, outcome: "won", moves: 40, checked: 0, host: "me" }));
    expect(bossVerdict(raid, 1200).flag).toBe(false);
  });
});

describe("looks human now: Release?", () => {
  // (An honest-looking match: 12 counted moves, all deep-checked; the engine's very best on 3, its top 3 on 8; evidence -10.)
  const m = (i: number, perf: number | null, over: Partial<ReleaseInput> = {}): ReleaseInput => ({
    score: 1,
    perf,
    counted: 12,
    evidence: -10,
    deepChecked: 12,
    deepMatch: 5,
    deepExact: 3,
    deepTop3: 8,
    deepDone: true,
    at: i * DAY,
    ...over,
  });
  const human = Array.from({ length: FAIRPLAY.release.matches }, (_, i) => m(i + 1, 1700 + 20 * i));

  it("the newest 10 pooled matches clearly human, none at the bar: suggested", () => {
    expect(looksHuman(human, 1)).toBe(true);
  });

  it("only once the newest 10 are deep-checked (N2); never if they're more engine-like than honest players that strong (S6)", () => {
    expect(looksHuman([...human.slice(1), m(20, 1800, { deepDone: false })], 1)).toBe(false);
    expect(looksHuman([...human.slice(1), m(20, 1800, { deepExact: undefined })], 1)).toBe(false);
    // (The engine on a third of the moves: its very best on 7 of 12, only 8 in its top 3: more engine-like than an honest 1,800.)
    expect(looksHuman(human.map((x) => ({ ...x, deepExact: 7, evidence: -7 })), 1)).toBe(false);
    // (Its 2nd or 3rd choice every move: never its very best, always its top 3.)
    expect(looksHuman(human.map((x) => ({ ...x, deepExact: 0, deepTop3: 12 })), 1)).toBe(false);
  });

  it("their average, not each one: a strong match among them is fine; fewer than 10 counted, an average too strong or too engine-like: not yet", () => {
    expect(looksHuman([...human.slice(1), m(20, 2500)], 1)).toBe(true);
    expect(looksHuman(human.slice(1), 1)).toBe(false);
    expect(looksHuman([...human.slice(1), m(20, 1800, { counted: 4 })], 1)).toBe(false);
    expect(looksHuman([...human.slice(1), m(20, null)], 1)).toBe(false);
    expect(looksHuman(human.map((x) => ({ ...x, perf: 2250 })), 1)).toBe(false);
    expect(looksHuman(human.map((x) => ({ ...x, evidence: 5 })), 1)).toBe(false);
  });

  it("any pooled match at the one-match bar, or a second pooling: never", () => {
    const engine = m(0, 2900, { evidence: 15, deepChecked: 20, deepMatch: 20 });
    expect(atBanBar(engine)).toBe(true);
    expect(looksHuman([engine, ...human], 1)).toBe(false);
    expect(looksHuman(human, 2)).toBe(false);
  });
});
