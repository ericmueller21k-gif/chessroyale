import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOSS_POWERS, TOWER_SHOP, mulberry32, type BossPowerState, type Settings } from "@chessroyale/core";
import { ITEM_STEP, MatchRunner, USE_STEP, bossRules, diceMarks, hisTurnFen, holdTargets, layerMoves, legalMoves, mergeLayers, rageOf, roadblockSquare, NO_MARKS, type BossRules, type TurnContext } from "../src/index.ts";
import { KIT_OPENING, fakeEngine, kitBattles, kitBosses, kitSettings, runBattle, towerBosses, type KitBattle, recordedGame } from "./boss-kit-lib.ts";

/**
 * The Battle Tower's items used from the God King's menu and as the floor begins (v2, Dec 7, phase B; chess tower-uses.ts, the runner's
 * useTowerItem and prepareItems): each one against every tower boss with powers through the boss kit (its checks on every position),
 * and what each does: Lullaby's empty meters, Extra Time's bank, Extra Strike's free Strike, Freeze's and Roadblock's holds binding his
 * next moves, Hush's quiet turn change, Slow Start's quiet first turns and Sleepy Bosses' weaker moves.
 */

type Seen = Record<string, unknown>;

/**
 * What every tower boss's everyTurn, passive and ultimate did, by `id:turn` (the review of #1318, M1): `ran`, everyTurn was called; `shown`,
 * the events everyTurn showed (what his move did); `power`, a power came (an event of the passive's or the ultimate's, a warning or an
 * ultimate set, or a warning of his own started or come: BossRules.warned). The runner calls them on copies too (a Hush's loud and quiet
 * runs): each call counts. `reset` before each battle (its keys are its own turns); `restore` puts the hooks back.
 */
interface PowerWatch {
  ran: Set<string>;
  shown: Map<string, Set<string>>;
  power: Set<string>;
  reset(): void;
  restore(): void;
}
function watchPowers(): PowerWatch {
  const undo: (() => void)[] = [];
  const w: PowerWatch = {
    ran: new Set(),
    shown: new Map(),
    power: new Set(),
    reset() {
      w.ran.clear();
      w.shown.clear();
      w.power.clear();
    },
    restore: () => undo.forEach((u) => u()),
  };
  for (const id of towerBosses()) {
    const rules = bossRules({ id }) as BossRules;
    const hooks = rules as unknown as Record<string, unknown>;
    for (const name of ["everyTurn", "passive", "ultimate"] as const) {
      const own = rules[name] as ((next: BossPowerState, t: TurnContext) => unknown) | undefined;
      if (!own) continue;
      hooks[name] = function (this: unknown, next: BossPowerState, t: TurnContext) {
        const key = `${id}:${t.turn}`;
        const before = { n: t.events.length, warn: next.warnAt, ult: next.ultAt, own: !!rules.warned?.(next) };
        const out = own.call(this, next, t);
        const fresh: string[] = t.events.slice(before.n).map((e) => e.kind);
        if (name === "everyTurn") {
          w.ran.add(key);
          const set = w.shown.get(key) ?? new Set<string>();
          for (const k of fresh) if (k !== "rushWarn") set.add(k);
          w.shown.set(key, set);
          if (!!rules.warned?.(next) !== before.own) w.power.add(key);
        } else if (fresh.length || next.warnAt !== before.warn || next.ultAt !== before.ult || out === true) w.power.add(key);
        return out;
      };
      undo.push(() => (hooks[name] = own));
    }
  }
  return w;
}

/**
 * The watch's check as a crowd turn begins: every boss's everyTurn ran at this turn change, quiet or not, and what it showed is in the turn's
 * events (a quiet turn change still shows what his move did: Wrangler's pull, Moo's moonbeam, Dash's slap).
 */
function shownChecks(w: PowerWatch, r: MatchRunner, out: string[]) {
  for (const b of r.sideBosses()) {
    const p = b.powers;
    const rules = bossRules(b);
    if (!p || !rules?.everyTurn) continue;
    const key = `${b.id}:${p.turn}`;
    if (!w.ran.has(key)) out.push(`${key}: everyTurn didn't run`);
    const kinds = new Set<string>(p.events.filter((e) => e.turn === p.turn).map((e) => e.kind));
    for (const k of w.shown.get(key) ?? []) if (!kinds.has(k)) out.push(`${key}: ${k} not shown`);
  }
}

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
        // (Every meter empty but one whose ultimate is under way: Lullaby leaves a running ultimate be. A meter of his own too: Chandy's,
        // a lone Wrangler's, Birdie's (BossRules.calm; the review of #1318, m5). No warning of his own left: Dash's Rush.)
        if (item === "lullaby") seen.lullaby = r.sideBosses().every((b) => !b.powers || b.powers.ultAt !== undefined || ((rageOf(b) ?? 0) <= 0 && !bossRules(b)?.warned?.(b.powers)));
        if (item === "extra-time") seen.bank = r.alive()[0]!.bankMs - before.bank;
        if (item === "extra-strike") seen.strike = { stagger: !!r.boss!.staggerNext, charges: r.boss!.kingCharges === before.charges };
      });
    },
  };
}

describe("tower items v2 (Dec 7): the God King's menu's and the floor's start items against every tower boss with powers", () => {
  let w: PowerWatch;
  beforeAll(() => {
    w = watchPowers();
  });
  afterAll(() => w.restore());

  it("each is used and does what it says, through the kit's checks on every position, his powers live", recordedGame(async () => {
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
        const unshown: string[] = [];
        let r: MatchRunner | null = null;
        w.reset();
        const run = await runBattle(floor(id, i, items, at, seen), null, (runner, fen, who) => {
          r = runner;
          if (who === "crowd") shownChecks(w, runner, unshown);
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
        // (Every turn change shows what his move did, a hushed one too: the review of #1318, M1.)
        expect(unshown, where).toEqual([]);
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
          // (Spent only on what it stopped: a passive's or an ultimate's doing, never a turn change that only shows his move.)
          expect(w.power.has(`${id}:${hush.used.quiet}`), `${where}: the Hush was spent on turn ${hush.used.quiet} with no power due`).toBe(true);
        }
        if (run.played[USE_STEP]) add("step");
      }
    }
    // (Every item used in most battles; the holds land on a piece or square in most; the Hush quiets a power in some.)
    for (const item of ["lullaby", "freeze", "roadblock", "hush", "extra-strike", "extra-time"]) expect(tally[item] ?? 0, item).toBeGreaterThanOrEqual(Math.floor(ids.length * 0.6));
    expect(tally["freeze:held"] ?? 0).toBeGreaterThanOrEqual(Math.floor(ids.length * 0.5));
    expect(tally["roadblock:held"] ?? 0).toBeGreaterThanOrEqual(Math.floor(ids.length * 0.5));
    expect(tally["hush:quiet"] ?? 0).toBeGreaterThanOrEqual(3);
  }), 300_000);

  it("Slow Start: no ultimate or its warning before the first power's turn plus 5, each turn change still showing his move; Sleepy Bosses: every other of their first 10 moves is the Strike's weaker one", async () => {
    const quietUntil = BOSS_POWERS.firstPassive + TOWER_SHOP.slowTurns;
    for (const [i, id] of towerBosses().entries()) {
      const early: string[] = [];
      const sleepy: number[] = [];
      const unshown: string[] = [];
      let r: MatchRunner | null = null;
      let pull: number | null = null;
      const claimed: number[] = [];
      w.reset();
      // (No Strike and no admin's trigger: their rage and ultimate come whatever the items do.)
      const run = await runBattle(floor(id, i, ["slow-start", "sleepy-bosses"], [], {}, {}, { strikes: [], triggerFrom: 99 }), null, (runner, _fen, who) => {
        r = runner;
        const p = runner.boss!.powers;
        if (who === "crowd") shownChecks(w, runner, unshown);
        // (No Strike in this battle: a sleepy move is never one the God King claims as his (bossLast.staggered; the review of #1318, m3).)
        if (who === "crowd" && (runner as unknown as { bossLast: { staggered?: boolean } | null }).bossLast?.staggered) claimed.push(runner.boss!.crowdMoves);
        // (Wrangler's long pull on his first move: its lasso shows as turn 2 begins, quiet or not.)
        if (who === "crowd" && p?.pull && p.events.some((e) => e.kind === "pull" && e.turn === p.turn)) pull = p.turn;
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
      expect(unshown, where).toEqual([]);
      expect(claimed, `${where}: a Strike claimed`).toEqual([]);
      if (id === "pig" && r!.boss!.powers?.pull) expect(pull, `${where}: the pull's moment`).toBe(2);
      if (id === "gardener") expect(run.events.has("plantMany"), `${where}: the opening toss`).toBe(true);
      // (Both used as the floor began.)
      expect((r!.state.towerItems ?? []).map((p) => p.used?.at), where).toEqual([0, 0]);
      expect(sleepy.every((n) => n % TOWER_SHOP.sleepyEvery === 1 && n <= TOWER_SHOP.sleepyMoves), where).toBe(true);
      expect(new Set(sleepy).size, where).toBeGreaterThanOrEqual(3);
    }
  }, 300_000);

  it("Dash's warned Scramble Rush: Lullaby calls it off, and so does a Hush at the turn change it would come at (the review of #1318, M1 and m5)", async () => {
    for (const item of ["lullaby", "hush"]) {
      const seen: Seen = {};
      const k = floor("dash", 3, [item], [5], seen);
      const use = k.crowdTurn!;
      let warned = 0;
      const came: number[] = [];
      const after: boolean[] = [];
      k.crowdTurn = (r) => {
        const p = r.boss!.powers!;
        // (His Rush warned as this turn began, as his everyTurn warns it at half a meter from turn 7: set here, so the test needn't wait for it.)
        if (r.boss!.crowdMoves === 5 && !warned && p.warnAt === undefined && p.ultAt === undefined && p.dash && !p.dash.rush) {
          r.state = { ...r.state, boss: { ...r.boss!, powers: { ...p, dash: { ...p.dash, rushWarn: p.turn } } } };
          warned = p.turn;
        }
        use(r);
        if (warned && r.boss!.crowdMoves === 5) after.push(!!bossRules(r.boss)!.warned!(r.boss!.powers!));
      };
      let r: MatchRunner | null = null;
      const run = await runBattle(k, null, (runner, _fen, who) => {
        r = runner;
        const rush = runner.boss!.powers?.dash?.rush;
        if (who === "crowd" && rush) came.push(rush.at + 1);
      });
      const where = `${item} against Dash's warned Rush`;
      expect(run.failures, where).toEqual([]);
      expect(warned, where).toBeGreaterThan(0);
      expect(seen[`${item}:used`], where).toBe(5);
      // (Lullaby: called off at once. Hush: at the next turn change, the one the Rush would have come at, and spent there.)
      if (item === "lullaby") expect(after[0], where).toBe(false);
      else expect(r!.state.towerItems?.[0]?.used?.quiet, where).toBe(warned + 1);
      expect(came.filter((t) => t === warned + 1), where).toEqual([]);
    }
  }, 120_000);

  it("Folio's warned Crease: Lullaby calls off its line with its warning (the review of #1318, m5)", async () => {
    const seen: Seen = {};
    const k = floor("folio", 0, ["lullaby"], [4], seen);
    const use = k.crowdTurn!;
    let line: string | null | undefined;
    let warned = false;
    k.crowdTurn = (r) => {
      const p = r.boss!.powers!;
      if (r.boss!.crowdMoves === 4 && !warned && p.warnAt === undefined && p.ultAt === undefined && p.folio) {
        r.state = { ...r.state, boss: { ...r.boss!, powers: { ...p, warnAt: p.turn, folio: { ...p.folio, warned: { line: "e", loss: null } } } } };
        warned = true;
      }
      use(r);
      if (warned && line === undefined) line = r.boss!.powers!.folio?.warned?.line ?? null;
    };
    const run = await runBattle(k, null);
    expect(run.failures).toEqual([]);
    expect(seen["lullaby:used"]).toBe(4);
    expect(line).toBe(null);
  }, 60_000);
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
    // (Roadblock's mark (diceMarks) bars its square to the bosses; on his only move, the board layer's lift leaves him that move.)
    const items = [{ item: "roadblock", holder: "you", used: { at: 3 }, hold: { squares: ["g8"], ply: 0 } }];
    const barred = (f: string) => layerMoves(mergeLayers("w", [diceMarks(items, 3, f)]), f);
    expect(barred("7k/8/5K2/8/8/8/8/8 b - - 0 1")).toEqual({ moves: ["h8h7"], lifted: false });
    expect(barred("7k/8/6KQ/8/8/8/8/8 b - - 0 1")).toEqual({ moves: ["h8g8"], lifted: true });
  });

  it("Freeze with nothing of theirs to hold (only his king can move): refused, never spent, and the menu's view says so; Roadblock still can (the review of #1318, a nit)", () => {
    const settings = kitSettings({ boss: "gingerbread", test: "", maxMoves: 40 }, { towerFloor: 3, towerItems: [{ item: "freeze", holder: "you" }, { item: "roadblock", holder: "you" }] });
    const r = new MatchRunner({ settings, rng: mulberry32(4), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    const id = r.state.boards[0]!;
    // (His pawn blocked by yours: his king alone has moves.)
    r.boards.set(id, { ...r.boards.get(id)!, fen: "k7/8/8/1p6/1P6/8/8/K7 w - - 0 1" });
    expect(r.useRefusal("you", "freeze", true)).toBe("nothing");
    expect(r.useTowerItem("you", "freeze", "h0")).toBe(false);
    expect(r.state.towerItems?.[0]?.used).toBeUndefined();
    const view = r.bossView()!.towerItems!;
    expect(view[0]?.nothing).toBe(true);
    expect(view[1]?.nothing).toBeUndefined();
    expect(r.useRefusal("you", "roadblock", true)).toBe(null);
  });

  it("a start item carried by two members: only the first holder's copy is used; an item off this floor (Queen's Return on a climb that has had one) never lands (the review of #1318, m2 and m1)", () => {
    const runner = (towerItems: Settings["towerItems"]) =>
      new MatchRunner({ settings: kitSettings({ boss: "gingerbread", test: "", maxMoves: 40 }, { towerFloor: 3, towerItemTest: true, towerItems }), rng: mulberry32(4), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    const r = runner([
      { item: "slow-start", holder: "a" },
      { item: "slow-start", holder: "b" },
      { item: "sleepy-bosses", holder: "b" },
    ]);
    expect((r.state.towerItems ?? []).map((p) => !!p.used)).toEqual([true, false, true]);
    // (?item=1's start lands a piece item at once: on, it's asked; off, never.)
    expect(runner([{ item: "extra-pawn", holder: "a" }]).nextStep()?.kind).toBe(ITEM_STEP);
    const off = runner([{ item: "extra-pawn", holder: "a", off: "climb" }]);
    expect(off.nextStep()?.kind).not.toBe(ITEM_STEP);
    expect(off.bossView()!.towerItems).toEqual([{ item: "extra-pawn", holder: "a", off: "climb" }]);
  });
});
