import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BOSS_CRATES,
  CRATES,
  TUTORIAL,
  adminFirst,
  copyTradeableAt,
  crateOfTutorialCopy,
  forgeBlock,
  forgeable,
  itemChance,
  mulberry32,
  neverTradeable,
  neverTrades,
  rollTutorialCrate,
  tradeable,
  tutorialCopyCrate,
  tutorialOddsLine,
  tutorialPool,
} from "../src/index.ts";

/** A finished tutorial's free crate (Eric, Dec 27; tutorial-crate.ts). */
afterEach(() => vi.restoreAllMocks());

describe("which crate it is", () => {
  it("is any series crate or released boss's crate, once each", () => {
    const ids = tutorialPool().map((c) => c.id);
    expect(ids).toEqual([...CRATES, ...BOSS_CRATES.filter((c) => !adminFirst({ id: c.boss }))].map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const never of ["mythic-1", "claus-1", "hunchess-welcome", "forge-crate"]) expect(ids).not.toContain(never);
  });

  it("each is equally likely: the roll's first number picks it by even shares", () => {
    const pool = tutorialPool();
    const n = pool.length;
    pool.forEach((c, i) => {
      for (const at of [i / n + 1e-9, (i + 1) / n - 1e-9]) {
        const rest = mulberry32(i + 1);
        let first = true;
        expect(rollTutorialCrate(() => (first ? ((first = false), at) : rest()))!.crate.id).toBe(c.id);
      }
    });
  });

  it("the item comes at that crate's own odds", () => {
    const crate = CRATES[0]!;
    const rng = mulberry32(27);
    const N = 8_000;
    const got: Record<string, number> = {};
    for (let i = 0; i < N; i++) {
      const { def } = rollTutorialCrate(rng, [crate])!.roll;
      got[def] = (got[def] ?? 0) + 1;
    }
    for (const def of crate.items) {
      const p = itemChance(crate, def);
      expect(Math.abs((got[def] ?? 0) / N - p), def).toBeLessThan(5 * Math.sqrt((p * (1 - p)) / N) + 1e-4);
    }
  });

  it("the odds line says the pool's own number, and reads right for one crate and none", () => {
    expect(tutorialOddsLine()).toBe(
      `The first time you finish each tutorial, you get a free crate that opens right away. It's one of ${tutorialPool().length} crates, each equally likely, at that crate's own odds. The item can't be traded or used at the Forge. It never comes with a bonus item or an etching.`,
    );
    expect(tutorialOddsLine(1)).toContain("It's always the same crate, at that crate's own odds.");
    expect(tutorialOddsLine(0)).toBe("The tutorials give no crates for now.");
    expect(rollTutorialCrate(mulberry32(1), [])).toBeNull();
  });

  it("is on, for all five parts", () => {
    expect(TUTORIAL.crates).toBe(true);
  });
});

describe("its item", () => {
  it("never trades and never takes a forge, whichever crate and item it is, though an ordinary copy may", () => {
    let ordinary = 0;
    for (const c of tutorialPool()) {
      const crate = tutorialCopyCrate(c.id);
      expect(crateOfTutorialCopy(crate)).toBe(c.id);
      expect([tradeable(crate), neverTrades(crate)]).toEqual([false, true]);
      for (const def of c.items) {
        const copy = { id: "a", def, crate, createdAt: 0, gotAt: null };
        expect(neverTradeable(copy), def).toBe(true);
        expect(copyTradeableAt(copy, []), def).toBeNull();
        expect(forgeBlock(def, { id: "a", crate, fischer: true }), def).toBe("welcome");
        if (forgeable(def, { id: "a", crate: c.id, fischer: true }) && copyTradeableAt({ ...copy, crate: c.id }, []) === 0) ordinary++;
      }
    }
    expect(ordinary).toBeGreaterThan(20);
  });
});
