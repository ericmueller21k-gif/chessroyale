import { describe, expect, it } from "vitest";
import { BOSS_POWERS, TOWER_SHOP, type Settings } from "@chessroyale/core";
import { MatchRunner, USE_STEP, bossAllowed, bossRules, hisTurnFen, holdTargets, legalMoves, rageOf, roadblockSquare, NO_MARKS } from "../src/index.ts";
import { kitBattles, kitBosses, runBattle, towerBosses, type KitBattle } from "./boss-kit-lib.ts";

/**
 * The Battle Tower's items used from the God King's menu and as the floor begins (v2, Dec 7, phase B; chess tower-uses.ts, the runner's
 * useTowerItem and prepareItems): each one against every tower boss with powers through the boss kit (its checks on every position),
 * and what each does: Lullaby's empty meters, Extra Time's bank, Extra Strike's free Strike, Freeze's and Roadblock's holds binding his
 * next moves, Hush's quiet turn change, Slow Start's quiet first turns and Sleepy Bosses' weaker moves.
 */

type Seen = Record<string, unknown>;

/** A kit battle of `id`'s carrying `items` (holder "you"), each used as your turn `at[i]` begins (your moves made). */
function floor(id: string, i: number, items: readonly string[], at: readonly number[], seen: Seen, extra: Partial<Settings> = {}, kit: Partial<KitBattle> = {}): KitBattle {
  const base = kitBattles(kitBosses().find((d) => d.id === id)!, 26)[0]!;
  return {
    ...base,
    ...kit,
    seed: base.seed + 7 * i,
    patch: { ...base.patch, towerFloor: 6, towerItems: items.map((item) => ({ item, holder: "you" })), ...extra },
    crowdTurn: (r) => {
      const n = r.boss!.crowdMoves;
      items.forEach((item, k) => {
        if (n !== at[k] || r.useRefusal("you", item)) return;
        const before = { bank: r.alive()[0]!.bankMs, charges: r.boss!.kingCharges };
        if (!r.useTowerItem("you", item, "h0")) return;
        seen[`${item}:used`] = n;
        // (Every rage meter empty but one whose ultimate is under way: Lullaby leaves a running ultimate be. Wrangler's meter is his own.)
        if (item === "lullaby") seen.lullaby = r.sideBosses().every((b) => !b.powers || b.powers.ultAt !== undefined || !!bossRules(b)?.meter || (rageOf(b) ?? 0) <= 0);
        if (item === "extra-time") seen.bank = r.alive()[0]!.bankMs - before.bank;
        if (item === "extra-strike") seen.strike = { stagger: !!r.boss!.staggerNext, charges: r.boss!.kingCharges === before.charges };
      });
    },
  };
}

describe("tower items v2 (Dec 7): the God King's menu's and the floor's start items against every tower boss with powers", () => {
  it("each is used and does what it says, through the kit's checks on every position, his powers live", async () => {
    const ids = towerBosses();
    const tally: Record<string, number> = {};
    const add = (k: string) => (tally[k] = (tally[k] ?? 0) + 1);
    for (const [i, id] of ids.entries()) {
      // (Lullaby, Freeze and Roadblock in one battle; Hush, Extra Strike and Extra Time in another: three carried in, as v2 carries.)
      for (const [items, at] of [
        [["lullaby", "freeze", "roadblock"], [9, 4, 6]],
        [["hush", "extra-strike", "extra-time"], [3, 5, 7]],
      ] as const) {
        const seen: Seen = {};
        const watched: { freeze: string[]; road: string[] } = { freeze: [], road: [] };
        let r: MatchRunner | null = null;
        const run = await runBattle(floor(id, i, items, at, seen), null, (runner, fen, who) => {
          r = runner;
          if (who !== "boss") return;
          // (His moves while a hold binds: never from Freeze's square, never onto Roadblock's (but when nothing else is left).)
          const plays = runner.state.towerItems ?? [];
          const n = runner.boss!.crowdMoves;
          const allowed = runner.bossAllowed() ?? legalMoves(fen);
          const fz = plays.find((p) => p.item === "freeze" && p.hold?.squares.length && p.used && n > p.used.at && n <= p.used.at + TOWER_SHOP.dice.moves.freeze.hold.moves);
          if (fz && allowed.length < legalMoves(fen).length) watched.freeze.push(...allowed.filter((m) => m.startsWith(fz.hold!.squares[0]!)));
          const rb = roadblockSquare(plays, n, true);
          if (rb && n > (plays.find((p) => p.item === "roadblock")?.used?.at ?? 99) && allowed.length < legalMoves(fen).length) watched.road.push(...allowed.filter((m) => m.slice(2, 4) === rb));
        });
        const where = `${items.join(", ")} against ${id}`;
        expect(run.failures, where).toEqual([]);
        expect(watched, where).toEqual({ freeze: [], road: [] });
        const plays = r!.state.towerItems ?? [];
        for (const [k, item] of items.entries()) if (plays[k]?.used) add(item);
        if (seen.lullaby !== undefined) expect(seen.lullaby, `${where}: the meters empty`).toBe(true);
        if (seen.bank !== undefined) expect(seen.bank, where).toBe(TOWER_SHOP.extraTimeSeconds * 1000);
        if (seen.strike) expect(seen.strike, where).toEqual({ stagger: true, charges: true });
        // (Freeze and Roadblock land as their step once the turn begins again: a hold, or nothing to hold.)
        for (const item of ["freeze", "roadblock"]) {
          const p = plays.find((x) => x.item === item);
          if (p?.used) {
            expect(p.hold, `${where}: ${item}'s hold`).toBeTruthy();
            if (p.hold!.squares.length) add(`${item}:held`);
          }
        }
        const hush = plays.find((x) => x.item === "hush");
        if (hush?.used?.quiet !== undefined) {
          add("hush:quiet");
          expect(hush.used.quiet).toBeGreaterThan(hush.used.at + 1);
        }
        if (run.played[USE_STEP]) add("step");
      }
    }
    // (Every item used in most battles; the holds land on a piece or square in most; the Hush quiets a power in some.)
    for (const item of ["lullaby", "freeze", "roadblock", "hush", "extra-strike", "extra-time"]) expect(tally[item] ?? 0, item).toBeGreaterThanOrEqual(Math.floor(ids.length * 0.6));
    expect(tally["freeze:held"] ?? 0).toBeGreaterThanOrEqual(Math.floor(ids.length * 0.5));
    expect(tally["roadblock:held"] ?? 0).toBeGreaterThanOrEqual(Math.floor(ids.length * 0.5));
    expect(tally["hush:quiet"] ?? 0).toBeGreaterThanOrEqual(3);
  }, 300_000);

  it("Slow Start: no ultimate or its warning before the first power's turn plus 5; Sleepy Bosses: every other of their first 10 moves is the Strike's weaker one", async () => {
    const quietUntil = BOSS_POWERS.firstPassive + TOWER_SHOP.slowTurns;
    for (const [i, id] of towerBosses().entries()) {
      const early: string[] = [];
      const sleepy: number[] = [];
      let r: MatchRunner | null = null;
      // (No Strike and no admin's trigger: their rage and ultimate come whatever the items do.)
      const run = await runBattle(floor(id, i, ["slow-start", "sleepy-bosses"], [], {}, {}, { strikes: [], triggerFrom: 99 }), null, (runner, _fen, who) => {
        r = runner;
        const turn = runner.boss!.crowdMoves + 1;
        if (who === "crowd" && turn < quietUntil)
          for (const b of runner.sideBosses()) {
            const p = b.powers;
            // (His meter can still fill from material lost and, for the bosses that fill in danger, from danger: the ultimate waits all the same.)
            if (p && (p.warnAt !== undefined || p.ultAt !== undefined)) early.push(`${b.id} turn ${turn}: ${JSON.stringify({ warnAt: p.warnAt, ultAt: p.ultAt })}`);
          }
        if (who === "boss" && runner.sleepyMove()) sleepy.push(runner.boss!.crowdMoves);
      });
      const where = `Slow Start and Sleepy Bosses against ${id}`;
      expect(run.failures, where).toEqual([]);
      expect(early, where).toEqual([]);
      // (Both used as the floor began.)
      expect((r!.state.towerItems ?? []).map((p) => p.used?.at), where).toEqual([0, 0]);
      expect(sleepy.every((n) => n % TOWER_SHOP.sleepyEvery === 1 && n <= TOWER_SHOP.sleepyMoves), where).toBe(true);
      expect(new Set(sleepy).size, where).toBeGreaterThanOrEqual(3);
    }
  }, 300_000);
});

describe("tower items v2: Freeze's and Roadblock's targets (pure)", () => {
  it("Freeze: his pieces that can move, never his king, most valuable first; Roadblock: the squares his moves land on; nothing hidden", () => {
    const fen = "r1bq1rk1/2p1bppp/p1np1n2/1p2p3/4P3/1BP2N1P/PP1P1PP1/RNBQR1K1 w - - 0 10";
    const freeze = holdTargets("freeze", fen, "w", 7, 3, NO_MARKS);
    expect(freeze.length).toBeGreaterThan(4);
    expect(freeze).not.toContain("g8");
    expect(freeze[0]).toBe("d8");
    const his = legalMoves(hisTurnFen(fen)!);
    expect(new Set(holdTargets("roadblock", fen, "w", 7, 3, NO_MARKS))).toEqual(new Set(his.map((m) => m.slice(2, 4))));
    expect(holdTargets("freeze", fen, "w", 7, 3, { ...NO_MARKS, hidden: new Set(["d8"]) })).not.toContain("d8");
    // (The board layer's lift: Roadblock on his only move leaves him that move.)
    void bossAllowed;
  });
});
