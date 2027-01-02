import { describe, expect, it, vi } from "vitest";
import { BOSS_ADMIN_FIRST, BOSS_CRATES, CRATES, CRATE_BONUS, WELCOME_CRATE_ID, bonusOddsLine, bonusPool, mulberry32, rollBonus } from "@chessroyale/core";

/** Runs `f` with `ids` in the game for admins first (BOSS_ADMIN_FIRST), and the list as it was after. */
const withAdminFirst = (ids: readonly string[], f: () => void): void => {
  const admins = BOSS_ADMIN_FIRST as string[];
  const was = [...admins];
  admins.push(...ids);
  try {
    f();
  } finally {
    admins.splice(0, admins.length, ...was);
  }
};

/**
 * The bonus crate (Eric, Nov 24; docs/decisions/2026-11-24-bonus-crate.md): 25% of openings also give a crate, any crate evenly (retired
 * ones too; not the Welcome Crate; not an admins-first boss's, except to an admin). It opens itself (Dec 23), so no key comes with it.
 */
describe("the bonus crate: the rule", () => {
  it("CRATE_BONUS.chance is 0.25, Eric's number, from the settings", () => {
    expect(CRATE_BONUS.chance).toBe(0.25);
  });

  it("the pool is built from the lists: every series crate and every boss's crate, but not an admins-first boss's (except to an admin), never the Welcome Crate", () => {
    const check = (hidden: readonly string[]) => {
      const ids = bonusPool().map((c) => c.id);
      const live = BOSS_CRATES.filter((c) => !BOSS_ADMIN_FIRST.includes(c.boss));
      expect(ids).toEqual([...CRATES.map((c) => c.id), ...live.map((c) => c.id)]);
      for (const id of ["beta-001", "winter-1", "boss-tiger", "boss-clown", "boss-gingerbread"]) expect(ids).toContain(id);
      for (const id of ["boss-timber", "boss-dash", "boss-birdie"]) expect(ids.includes(id), id).toBe(!hidden.includes(id));
      expect(ids).not.toContain(WELCOME_CRATE_ID);
      // An admin's: every crate there is.
      expect(bonusPool(true).map((c) => c.id)).toEqual([...CRATES, ...BOSS_CRATES].map((c) => c.id));
      expect(bonusPool(true).map((c) => c.id)).not.toContain(WELCOME_CRATE_ID);
      // No crate twice.
      expect(new Set(ids).size).toBe(ids.length);
    };
    // (Today every boss with a crate is out for everyone, Timber, Dash and Birdie too since Jan 1; then with those three admins first.)
    check([]);
    withAdminFirst(["timber", "dash", "birdie"], () => check(["boss-timber", "boss-dash", "boss-birdie"]));
  });
});

describe("the bonus crate: the odds", () => {
  it("about 25% over many seeded rolls, each crate in the pool about as likely as the others", () => {
    const N = 40_000;
    const pool = bonusPool().map((c) => c.id);
    const counts = new Map<string, number>(pool.map((id) => [id, 0]));
    let hits = 0;
    for (let s = 1; s <= N; s++) {
      const b = rollBonus(mulberry32(s * 2654435761));
      if (!b) continue;
      hits++;
      expect(pool).toContain(b.id);
      counts.set(b.id, counts.get(b.id)! + 1);
    }
    // 40,000 at 0.25: 10,000 expected, sd about 87; within 4 sd.
    expect(Math.abs(hits - N * CRATE_BONUS.chance)).toBeLessThan(350);
    // Each crate: hits / pool size expected, sd about sqrt(hits/k); within 5 sd.
    const each = hits / pool.length;
    for (const [id, n] of counts) expect(Math.abs(n - each), id).toBeLessThan(5 * Math.sqrt(each));
  });

  it("an admin's pool has the admins-first crates too, each equally likely", () => {
    withAdminFirst(["timber", "dash", "birdie"], () => {
      const seen = new Set<string>();
      for (let s = 1; s <= 4000; s++) {
        const b = rollBonus(mulberry32(s), { admin: true, force: true });
        seen.add(b!.id);
      }
      expect([...seen].sort()).toEqual(bonusPool(true).map((c) => c.id).sort());
      expect(seen).toContain("boss-birdie");
    });
  });

  it("the test switch: `true` always gives one (its crate rolled); a crate's id gives that one; an id outside the pool is as `true`", () => {
    for (let s = 1; s <= 200; s++) expect(rollBonus(mulberry32(s), { force: true })).not.toBeNull();
    expect(rollBonus(mulberry32(7), { force: "winter-1" })!.id).toBe("winter-1");
    expect(rollBonus(mulberry32(7), { force: "boss-tiger" })!.id).toBe("boss-tiger");
    expect(rollBonus(mulberry32(7), { force: "boss-birdie" })!.id).toBe("boss-birdie");
    // (While a boss is admins first, a player's switch can't name its crate; an admin's can.)
    withAdminFirst(["birdie"], () => {
      expect(rollBonus(mulberry32(7), { force: "boss-birdie" })!.id).not.toBe("boss-birdie");
      expect(rollBonus(mulberry32(7), { force: "boss-birdie", admin: true })!.id).toBe("boss-birdie");
    });
  });

  it("the same seed rolls the same bonus (the server's roll is the item's own stream, so a seed replays the whole opening)", () => {
    for (let s = 1; s <= 50; s++) expect(rollBonus(mulberry32(s))).toEqual(rollBonus(mulberry32(s)));
  });
});

describe("the bonus crate: edges and its words (the review, Nov 25)", () => {
  it("an empty pool gives no bonus, never a throw (even forced)", async () => {
    vi.resetModules();
    vi.doMock("../src/crates.ts", async (orig) => ({ ...(await orig<typeof import("../src/crates.ts")>()), CRATES: [], BOSS_CRATES: [] }));
    try {
      const empty = await import("../src/bonus-crate.ts");
      expect(empty.bonusPool(true)).toEqual([]);
      for (let s = 1; s <= 50; s++) expect(empty.rollBonus(mulberry32(s))).toBeNull();
      expect(empty.rollBonus(mulberry32(1), { force: true })).toBeNull();
      expect(empty.rollBonus(mulberry32(1), { force: "winter-1", admin: true })).toBeNull();
      expect(empty.bonusOddsLine()).toBe("Opening a crate gives no bonus item for now.");
    } finally {
      vi.doUnmock("../src/crates.ts");
      vi.resetModules();
    }
  });

  it("the odds line is exact and says what you receive, an item: which openings, the chance, how many crates, at which odds (Dec 23)", () => {
    expect(bonusOddsLine()).toBe(
      `Opening a series or boss crate also gives a bonus item 25% of the time. It comes from one of ${bonusPool().length} crates, each equally likely, at that crate's own odds. A bonus item never gives another.`,
    );
    // (Never a crate or a key to keep, nor another opening; and not "every opening": the Welcome Crate's gives none.)
    expect(bonusOddsLine()).not.toMatch(/bonus crate|key|free|every opening|spin/i);
    expect(bonusOddsLine(0.3, 10)).toContain("a bonus item 30% of the time. It comes from one of 10 crates, each equally likely,");
    expect(bonusOddsLine(0.25, 1)).toContain("It comes from one crate, at that crate's own odds.");
    expect(bonusOddsLine(0)).toBe("Opening a crate gives no bonus item for now.");
  });
});
