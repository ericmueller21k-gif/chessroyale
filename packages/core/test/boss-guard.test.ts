import { describe, expect, it } from "vitest";
import { FAIRPLAY, atBanBar, bossCounts, bossVerdict, floorBossCount, floorStrength, honestWinChance, looksHuman, oneIn, tailLog10, type BossBattle, type LevelInput } from "../src/index.ts";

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
  it("solo and tower floors always; online only when their own device played the boss unchecked; never without a level", () => {
    const at = 1;
    expect(bossCounts({ kind: "alone", at, level: 1600, outcome: "won", moves: 30 }, "me")).toBe(true);
    expect(bossCounts({ kind: "tower", at, level: 900, outcome: "lost", moves: 30 }, "me")).toBe(true);
    expect(bossCounts({ kind: "raid", at, level: 2000, outcome: "won", moves: 30, checked: 1, host: "me" }, "me")).toBe(false);
    expect(bossCounts({ kind: "party", at, level: 2000, outcome: "won", moves: 30, checked: 0, host: "friend" }, "me")).toBe(false);
    expect(bossCounts({ kind: "party", at, level: 2000, outcome: "won", moves: 30, checked: 0, host: "me" }, "me")).toBe(true);
    expect(bossCounts({ kind: "alone", at, level: null, outcome: "won", moves: 30 }, "me")).toBe(false);
  });
});

describe("the verdict", () => {
  it("never flags a single game, however strong the boss", () => {
    const v = bossVerdict([floor(80, 2650)], "me", 1200);
    expect(v.flag).toBe(false);
    expect(v.numbers.wins).toBe(1);
  });

  it("a climb to floor 50 (two lives spent) by a 1,500 player or stronger, or one with no online strength, isn't flagged: Maia's floors", () => {
    const climb = Array.from({ length: 50 }, (_, i) => floor(i + 1, floorStrength(i + 1, floorBossCount(i + 1)).rating, i === 17 || i === 33 ? "lost" : "won"));
    expect(climb.at(-1)!.level).toBe(1710);
    for (const strength of [null, 1500, 2000, 2400]) expect(bossVerdict(climb, "me", strength).flag).toBe(false);
  });

  it("a perfect climb far above their strength: Stockfish's floors 51 to 75 won in a row by a 1,400 player", () => {
    const climb = Array.from({ length: 25 }, (_, i) => floor(51 + i, 1750 + 31 * i));
    const v = bossVerdict(climb, "me", 1400);
    expect(v.flag).toBe(true);
    expect(v.reasons[0]).toMatch(/^won 25 of 25 boss battles with online strength 1,400; an honest player expects about [\d.]+: 1 in /);
    expect(v.reasons.at(-1)).toBe("strongest boss beaten 2,494; tower: floors won up to 75, 25 in a row without a loss");
    expect(v.numbers).toMatchObject({ battles: 25, wins: 25, topFloor: 75, floorRun: 25, unknown: false });
    // (The same climb by a player strong enough for it: nothing.)
    expect(bossVerdict(climb, "me", 2500).flag).toBe(false);
  });

  it("a new account with no online games clearing high floors: weighed as unknownStrength", () => {
    const climb = Array.from({ length: 24 }, (_, i) => floor(76 + i, floorStrength(76 + i, floorBossCount(76 + i)).rating));
    const v = bossVerdict(climb, "me", null);
    expect(v.flag).toBe(true);
    expect(v.numbers.unknown).toBe(true);
    expect(v.reasons[0]).toContain("no online strength (counted as 1,800)");
    // (Floors 60 to 79 won in a row with no online strength: not yet.)
    expect(bossVerdict(Array.from({ length: 20 }, (_, i) => floor(60 + i, floorStrength(60 + i, floorBossCount(60 + i)).rating)), "me", null).flag).toBe(false);
  });

  it("Boss alone: Very hard (Maia 2500) beaten 8 times in 10 by a 1,000 player flags; 4 times in 10 doesn't", () => {
    const alone = (i: number, won: boolean): BossBattle => ({ kind: "alone", at: i, level: 2500, outcome: won ? "won" : "lost", moves: 45 });
    expect(bossVerdict(Array.from({ length: 10 }, (_, i) => alone(i, i < 8)), "me", 1000).flag).toBe(true);
    expect(bossVerdict(Array.from({ length: 10 }, (_, i) => alone(i, i < 4)), "me", 1000).flag).toBe(false);
  });

  it("wins too fast: quick wins against strong bosses flag even where the win count alone wouldn't", () => {
    // (Very hard (Maia 2500) beaten 6 times in 12 by a 900 player, each in 12 moves.)
    const battles = Array.from({ length: 12 }, (_, i): BossBattle => ({ kind: "alone", at: i, level: 2500, outcome: i < 6 ? "won" : "lost", moves: i < 6 ? 12 : 50 }));
    const v = bossVerdict(battles, "me", 900);
    expect(v.numbers.tail).toBeGreaterThan(-s.tailBar);
    expect(v.flag).toBe(true);
    expect(v.reasons[0]).toMatch(/^6 wins in 15 moves or fewer with online strength 900: 1 in /);
    // (The same wins in 40 moves each: not quick, nothing.)
    expect(bossVerdict(battles.map((b) => ({ ...b, moves: 40 })), "me", 900).flag).toBe(false);
  });

  it("an online raid's result counts only on their own unchecked device", () => {
    const raid = (host: string, checked: number): BossBattle[] => Array.from({ length: 10 }, (_, i) => ({ kind: "raid", at: i, level: 3000, outcome: "won", moves: 40, checked, host }));
    expect(bossVerdict(raid("me", 1), "me", 1200).flag).toBe(false);
    expect(bossVerdict(raid("other", 0), "me", 1200).flag).toBe(false);
    expect(bossVerdict(raid("me", 0), "me", 1200).flag).toBe(true);
  });
});

describe("looks human now: Release?", () => {
  const m = (i: number, perf: number | null, over: Partial<LevelInput> = {}): LevelInput => ({ score: 1, perf, counted: 12, evidence: 1, deepChecked: 0, deepMatch: 0, at: i * DAY, ...over });
  const human = Array.from({ length: FAIRPLAY.release.matches }, (_, i) => m(i + 1, 1700 + 20 * i));

  it("the newest 10 pooled matches clearly human, none at the bar: suggested", () => {
    expect(looksHuman(human, 1)).toBe(true);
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
