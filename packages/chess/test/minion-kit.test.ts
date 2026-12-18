import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, RAID_SETTINGS, minions, mulberry32, type Settings } from "@chessroyale/core";
import { MatchRunner, bossPowers, bossRules, legalMoves } from "../src/index.ts";
import { KIT_OPENING, KIT_STRESS, StockfishMoves, fakeEngine, kitBosses, quickSearches, runBattle, type KitBattle } from "./boss-kit-lib.ts";

/**
 * A boss with no powers: a dungeon's minion (Eric's brief, Dec 17; core's `minion`). The shared boss kit (boss-kit.test.ts) walks the
 * bosses with powers; this is its battle for the ones without: the same driver and the same invariants after every step, as a dungeon
 * starts one (the minion's id and nothing else: no test switch, no "unfinished" or "hidden" bosses).
 */

let sf: StockfishMoves;
let undoSearches: () => void;
beforeAll(async () => {
  undoSearches = quickSearches();
  sf = new StockfishMoves();
  await sf.init();
}, 30_000);
afterAll(() => {
  sf?.close();
  undoSearches?.();
});

/** A match as the dungeon starts one: the boss by id, on a real match's settings. */
const asDungeon: Partial<Settings> = { bossUnfinished: false, bossHidden: false, bossPowerTest: "" };

describe("a boss with no powers plays a whole battle (a dungeon's minion)", () => {
  it("the kit's roster walk leaves the minions to this file", () => {
    expect(minions().length).toBeGreaterThan(0);
    for (const d of minions()) {
      expect(kitBosses().map((b) => b.id)).not.toContain(d.id);
      // (No rules at all, but for Santa's, which are his opening alone, the missing piece: bosses/santa.ts, santa.test.ts.)
      expect(Object.keys(bossRules({ id: d.id }) ?? {}).filter((k) => !(d.id === "santa" && ["id", "opening", "passive", "ultimate"].includes(k))), d.id).toEqual([]);
      expect(bossPowers({ id: d.id }), d.id).toBeNull();
    }
  });

  for (const d of minions()) {
    it(`${d.name}: three seeded battles keep every invariant, with no power moment and no step of a boss's`, async () => {
      const battles: KitBattle[] = [
        { boss: d.id, seed: 11, side: "w", test: "", triggerFrom: 1, strikes: [3, 9], maxMoves: 24, opening: KIT_OPENING, patch: asDungeon },
        { boss: d.id, seed: 12, side: "b", test: "", triggerFrom: 1, strikes: [6], maxMoves: 24, opening: KIT_OPENING, patch: asDungeon },
        { boss: d.id, seed: 13, side: "w", test: "", triggerFrom: 999, strikes: [], maxMoves: 24, opening: KIT_STRESS, patch: asDungeon },
      ];
      for (const k of battles) {
        const run = await runBattle(k, sf);
        expect(run.failures, run.failures.join("\n")).toEqual([]);
        // (The runner met the minion asked for: runBattle fails a battle that met anyone else.)
        expect(run.steps).toBeGreaterThan(20);
        expect([...run.events], `${d.id} seed ${k.seed}`).toEqual([]);
        expect(Object.keys(run.played).sort(), `${d.id} seed ${k.seed}`).toEqual(["boss", "crowd"]);
      }
    }, 60_000);
  }

  it("its view has no powers (no meter, no banner), its name and icon, and a level from the rating it plays at", () => {
    for (const d of minions()) {
      const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossId: d.id, bossAloneMaia: 700, bossDifficulty: 0 } as Settings;
      const r = new MatchRunner({ settings, rng: mulberry32(5), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
      const view = r.bossView()!;
      expect(view.id).toBe(d.id);
      expect(view.name).toBe(d.name);
      expect(view.icon).toBe(d.icon);
      expect(view.powers).toBeUndefined();
      expect(view.level).not.toBeNull();
      expect(r.several()).toBe(false);
      // (Nothing limits the crowd's moves, and the trigger admins pull does nothing.)
      r.deal();
      expect(r.crowdAllowed()).toBeNull();
      expect(JSON.parse(JSON.stringify(view)).id).toBe(d.id);
      expect(legalMoves(r.boards.get(0)!.fen).length).toBeGreaterThan(0);
    }
  });

  it("the same minion twice gets the same battle from the same seed", () => {
    const start = () => {
      const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossId: "little-snowman", bossAloneMaia: 700, bossDifficulty: 0 } as Settings;
      const r = new MatchRunner({ settings, rng: mulberry32(9), engines: [fakeEngine()], library: [KIT_OPENING, KIT_STRESS], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "b" });
      return JSON.stringify(r.bossView());
    };
    expect(start()).toBe(start());
  });
});
