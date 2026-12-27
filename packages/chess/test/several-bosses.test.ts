import { describe, expect, it } from "vitest";
import { BATTLE_TOWER, BOSS_BRAIN, BOSS_POWERS, DEFAULT_SETTINGS, floorDraw, hiddenBosses, lastStandDue, mulberry32, newRun, startFloor, towerPool } from "@chessroyale/core";
import type { BossState, Settings } from "@chessroyale/core";
import { MatchRunner, boardAltered, bossRules, crowdAllowed, legalMoves, pieceAt, rageNow, rageOf, rageSpeedOf, rageTick, sideRates, triggerUltimate } from "../src/index.ts";
import { KIT_OPENING, fakeEngine, kitBosses, kitSettings, runBattle, sideTracked, withUltQuiet, type KitBattle, recordedGames } from "./boss-kit-lib.ts";

import { grows } from "../src/bosses/gardener.ts";
import { dueKind, landDue, playDue } from "./steps-lib.ts";

/**
 * Several bosses on one side (Battle Tower PR 6; docs/decisions/2026-11-18-several-bosses.md): the deal, the turn order, the
 * merged layer, one ultimate a turn change, the meters at BATTLE_TOWER.rageScale, and the design's out-of-turn rules. The boss
 * kit over every pair and a sample of threes is boss-kit-side.test.ts.
 */

const runner = (bosses: readonly string[], test = "", seed = 5, patch: Partial<Settings> = {}) =>
  new MatchRunner({ settings: kitSettings({ boss: bosses[0]!, bosses, test, maxMoves: 30 }, patch), rng: mulberry32(seed), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });

/** The paths where two plain values differ. */
const diffKeys = (a: unknown, b: unknown, at = ""): string[] => {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return [at || "(root)"];
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].flatMap((k) => diffKeys((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${at}.${k}`));
};

/** The boss with this id on the side, in full. */
const sideBoss = (r: MatchRunner, id: string): BossState => r.sideBosses().find((b) => b.id === id)!;

const battle = (bosses: string[], test = "", triggerFrom = 99, maxMoves = 24): KitBattle => ({ boss: bosses[0]!, bosses, seed: 11, side: "w", test, triggerFrom, strikes: [], maxMoves, opening: KIT_OPENING });

describe("several bosses: Chub & Chirp's Pawn Bounce (review of #883)", () => {
  it("your double push knocked back on his turn reaches the other bosses as a move (Chandy's lock follows the pawn); the Turf is off", async () => {
    const r = runner(["hopper", "chandy"]);
    r.deal();
    await r.score(new Map([["h0", { move: "e2e4", thinkMs: 1000 }]]));
    expect(r.boss!.id).toBe("hopper");
    // (A lock of Chandy's on your pushed pawn, as his capture would teach it.)
    r.state = { ...r.state, bosses: r.state.bosses!.map((o) => (o.id === "chandy" ? { ...o, powers: { ...o.powers!, chandy: { ...o.powers!.chandy!, locks: [{ square: "e4", piece: "p", at: 0 }] } } } : o)) };
    expect(dueKind(r)).toBe("hop");
    expect(landDue(r, "hop", null)).toEqual({ at: 1, from: "e4", to: "e3" });
    const board = r.boards.get(0)!;
    expect(pieceAt(board.fen, "e3")).toEqual({ color: "w", type: "p" });
    expect(sideBoss(r, "chandy").powers!.chandy!.locks.map((l) => l.square)).toEqual(["e3"]);
    expect(sideBoss(r, "hopper").powers!.turf ?? null).toBeNull();
    // (His move from the bounced position, then the next boss's.)
    await r.playBoss();
    expect(legalMoves(r.boards.get(0)!.fen).length).toBeGreaterThan(0);
  });
});

describe("several bosses: the Stranger's Gravity Well (the crash hunt, Dec 23, battle 530)", () => {
  it("a pawn Alfil's Tusks marked, pulled off its square by the Well: his cast is let go at once, never drawn on an empty square", async () => {
    const r = runner(["stranger", "alfil"], "gravity");
    for (let i = 0; i < 40 && dueKind(r) !== "gravity"; i++) {
      if (r.bossToMove()) {
        if (r.nextStep("hisTurn")) await r.playStep();
        else await r.playBoss();
        continue;
      }
      r.deal();
      const board = r.boards.get(0)!;
      await r.score(new Map([["h0", { move: [...(r.crowdAllowed() ?? legalMoves(board.fen))].sort()[0]!, thinkMs: 1000 }]]));
    }
    expect(dueKind(r)).toBe("gravity");
    const fen = r.boards.get(0)!.fen;
    const pawns = (f: string) => ["a", "b", "c", "d", "e", "f", "g", "h"].flatMap((file) => [2, 3, 4, 5, 6, 7].map((rank) => `${file}${rank}`)).filter((sq) => pieceAt(f, sq)?.color === "b" && pieceAt(f, sq)?.type === "p");
    const ask = r.stepAsk() as { candidates: string[] };
    const pulled = ask.candidates.map((to) => ({ to, gone: pawns(fen).filter((sq) => !pawns(to).includes(sq)) })).find((c) => c.gone.length)!;
    const cast = [pulled.gone[0]!, pawns(fen).find((sq) => sq !== pulled.gone[0])!];
    r.state = { ...r.state, bosses: r.state.bosses!.map((o) => (o.id === "alfil" ? { ...o, powers: { ...o.powers!, tusks: { turn: 1, at: r.boss!.crowdMoves, pawns: cast } } } : o)) };
    expect(r.applyStep(pulled.to, "gravity")?.kind).toBe("gravity");
    expect(r.boards.get(0)!.fen).toBe(pulled.to);
    expect(sideBoss(r, "alfil").powers!.tusks ?? null).toBeNull();
  });
});

describe("several bosses: Chub & Chirp's Carrot Patch (audit pass 3, item 22)", () => {
  /** A floor of Chub & Chirp and Ginger from a position of our own (you, White, to move), the race on with these carrots. */
  const racing = (fen: string, squares: string[]) => {
    const r = runner(["hopper", "gingerbread"]);
    const board = r.boards.get(0)!;
    r.boards.set(0, { ...board, fen, bases: [...(board.bases ?? []), { ply: board.history.length, fen }] });
    const race = (o: BossState["powers"]) => ({ ...o!, ultAt: 0, ults: 1, carrots: { at: 0, squares, pulls: [], crowdMoves: 0, bossMoves: 0 } });
    r.state = { ...r.state, boss: r.state.boss!.id === "hopper" ? { ...r.state.boss!, powers: race(r.state.boss!.powers) } : r.state.boss, bosses: r.state.bosses!.map((o) => (o.id === "hopper" ? { ...o, powers: race(o.powers) } : o)) };
    return r;
  };
  const crowd = async (r: MatchRunner, move: string) => {
    r.deal();
    await r.score(new Map([["h0", { move, thinkMs: 1000 }]]));
  };
  const carrots = (r: MatchRunner) => sideBoss(r, "hopper").powers!.carrots!;

  it("the other boss's move onto a carrot pulls it for the side, and counts as one of the side's race moves; your next move never takes it", async () => {
    // (Your rook on b1, the side's knight on d6: each one move from b5.)
    const r = racing("4k3/8/3n4/8/8/8/8/1R5K w - - 0 30", ["b5", "g4"]);
    await crowd(r, "h1g1");
    expect(r.boss!.id).toBe("hopper");
    r.applyBossMove("e8f8");
    await crowd(r, "g1h1");
    expect(r.boss!.id).toBe("gingerbread");
    r.applyBossMove("d6b5");
    expect(carrots(r).pulls).toEqual([{ square: "b5", by: "boss", at: 2 }]);
    expect([carrots(r).crowdMoves, carrots(r).bossMoves]).toEqual([2, 2]);
    await crowd(r, "h1g1");
    expect(carrots(r).pulls.map((p) => [p.square, p.by])).toEqual([["b5", "boss"]]);
  });

  it("a piece of the side's put on a carrot outside a move (another boss's power) is never your pull", async () => {
    const r = racing("4k3/8/8/1n6/8/8/8/1R5K w - - 0 30", ["b5", "g4"]);
    await crowd(r, "h1g1");
    expect(carrots(r).pulls).toEqual([]);
  });
});

describe("several bosses: Dash's Scramble Rush at another boss's turn change (audit pass 3, item 23)", () => {
  it("the Rush comes as warned though the next boss is someone else's turn: Dash holds the focus for it and his extra move, then the order goes on", async () => {
    const r = runner(["gingerbread", "dash"], "rush");
    const crowd = async () => {
      r.deal();
      const fen = r.boards.get(0)!.fen;
      await r.score(new Map([["h0", { move: [...(r.crowdAllowed() ?? legalMoves(fen))].sort()[0]!, thinkMs: 1000 }]]));
    };
    // (Turn 1: Ginger replies; turn 2: the warning, Dash replies; turn 3 begins with Ginger next up, and the Rush comes.)
    await crowd();
    expect(r.boss!.id).toBe("gingerbread");
    await r.playBoss();
    expect(sideBoss(r, "dash").powers!.dash!.rushWarn).toBe(2);
    await crowd();
    expect(r.boss!.id).toBe("dash");
    await r.playBoss();
    expect(sideBoss(r, "dash").powers!.dash!.rush?.at).toBe(2);
    expect(r.boss!.id).toBe("dash");
    expect(dueKind(r)).toBe("rush");
    // (Nobody put anything back: the Rush failed, his extra move due and played, then Ginger's turn as the order goes.)
    expect(landDue(r, "rush", { h0: {} }, "h0").held).toBe(false);
    expect(dueKind(r)).toBe("extra");
    expect(await playDue(r, "extra")).not.toBeNull();
    expect(dueKind(r)).toBeNull();
    expect(r.boss!.id).toBe("gingerbread");
    await crowd();
    expect(r.boss!.id).toBe("gingerbread");
  });

  it("a held Rush at Ginger's turn change: the focus moves on as it lands, and the view still carries Dash's own rush with its verdict (review of #1301)", async () => {
    const r = runner(["gingerbread", "dash"], "rush");
    const crowd = async () => {
      r.deal();
      const fen = r.boards.get(0)!.fen;
      await r.score(new Map([["h0", { move: [...(r.crowdAllowed() ?? legalMoves(fen))].sort()[0]!, thinkMs: 1000 }]]));
    };
    await crowd();
    await r.playBoss();
    await crowd();
    await r.playBoss();
    expect(dueKind(r)).toBe("rush");
    const swept = sideBoss(r, "dash").powers!.dash!.rush!.moves;
    expect(landDue(r, "rush", { h0: Object.fromEntries(swept.map((m) => [m.from, m.from])) }, "h0").held).toBe(true);
    expect(r.boss!.id).toBe("gingerbread");
    // (The screens read it from Dash's own part: the app's ownPowers.)
    const dash = r.bossView()!.side!.bosses.find((b) => b.id === "dash")!;
    expect([dash.powers?.dash?.rush?.correct, dash.powers?.dash?.rush?.extra]).toEqual([swept.length, undefined]);
  });
});

describe("several bosses: the deal", () => {
  it("deals every boss in the order given, from the starting position, the first to reply; their own seeds, strengths and powers", () => {
    const r = runner(["gingerbread", "clown", "moo"]);
    expect(r.state.bosses!.map((o) => o.id)).toEqual(["gingerbread", "clown", "moo"]);
    expect(r.boss!.id).toBe("gingerbread");
    expect(r.state.focus).toBe(0);
    expect(r.state.moved).toBe(2);
    expect(r.sideBosses().map((b) => b.id)).toEqual(["gingerbread", "clown", "moo"]);
    expect(new Set(r.state.bosses!.map((o) => o.powers!.seed)).size).toBe(3);
    expect(r.boss!.crowdMoves).toBe(0);
    expect(legalMoves(r.boards.get(0)!.fen).length).toBe(20);
  });

  it("never a pair BATTLE_TOWER.apart keeps apart (Hollow with Smudgy; Nov 19: Smudgy with Alfil, Alfil with Grex, Dash with Smudgy), never an unknown boss or the same boss twice", () => {
    expect(BATTLE_TOWER.apart).toEqual([["hollow", "smudgy"], ["smudgy", "alfil"], ["alfil", "grex"], ["dash", "smudgy"]]);
    expect(() => runner(["hollow", "gingerbread", "smudgy"])).toThrow(/never share a floor/);
    expect(() => runner(["alfil", "smudgy"])).toThrow(/never share a floor/);
    expect(() => runner(["grex", "moo", "alfil"])).toThrow(/never share a floor/);
    expect(() => runner(["smudgy", "dash"])).toThrow(/never share a floor/);
    expect(() => runner(["gingerbread", "nobody"])).toThrow(/no boss/);
    expect(() => runner(["gingerbread", "gingerbread"])).toThrow(/different bosses/);
    expect(() => runner(["gingerbread", "clown", "moo", "bigboy"])).toThrow(/different bosses/);
  });

  it("a tower floor (core startFloor; audit 1, finding 7): its bosses from the run's deal, every one at the floor's strength with no roster offset, a party's too; Stockfish from floor 51, its best on 99", () => {
    // (Floor 1 from a run's deal: one boss, through the one-boss start, at 600: no lone boss's bonus before floor 11, Dec 23.)
    const pool = towerPool();
    const first = startFloor(newRun(42, pool), pool)!;
    const lone = runner(first.settings.bossIds!, "", 5, first.settings);
    expect(lone.sideBosses().map((b) => b.id)).toEqual(first.run.floors[0]);
    expect(lone.boss!.elo).toBe(600);
    // (Floor 1's draw looser than BOSS_BRAIN's, floor 10's its own, never a gift on either: core floorDraw, carried with the plan.)
    expect(lone.bossBrainPlan("", true)).toEqual({ brain: BOSS_BRAIN.brain, rating: 600, stockfishShare: 0, draw: floorDraw(1) });
    // (Folio +150 and Ginger -100 on the roster: off the tower, two strengths; on floor 10, both the floor's 630 for two bosses (Dec 23: 730 less 100), alone or a party.)
    expect(runner(["folio", "gingerbread"]).state.bosses!.map((o) => o.elo)).toEqual([2150, 1900]);
    for (const people of [1, 2]) {
      const entrants = Array.from({ length: people }, (_, i) => ({ id: `h${i}`, name: `H${i}`, isBot: false }));
      const r = new MatchRunner({ settings: kitSettings({ boss: "folio", bosses: ["folio", "gingerbread"], test: "", maxMoves: 30 }, { towerFloor: 10 }), rng: mulberry32(5), engines: [fakeEngine()], library: [KIT_OPENING], entrants, raidSide: "w" });
      expect(r.state.bosses!.map((o) => o.elo)).toEqual([630, 630]);
      expect(r.bossBrainPlan("", true)).toEqual({ brain: BOSS_BRAIN.brain, rating: 630, stockfishShare: 0, draw: { temperature: BOSS_BRAIN.temperature, topP: BOSS_BRAIN.topP, noGift: true } });
    }
    // (Floor 60's three: Stockfish at 1829 (2029 less 200 since Dec 10), each; floor 99: its best every move.)
    const sf = runner(["gingerbread", "clown", "moo"], "", 5, { towerFloor: 60 });
    expect(sf.state.bosses!.map((o) => o.elo)).toEqual([1829, 1829, 1829]);
    expect(sf.bossBrainPlan("", true)).toEqual({ brain: "stockfish", rating: null, stockfishShare: 0 });
    expect(sf.bossMoveKind()).toBe("elo");
    const top = runner(["gingerbread", "clown", "moo"], "", 5, { towerFloor: 99 });
    expect(top.state.bosses!.map((o) => o.elo)).toEqual([3190, 3190, 3190]);
    expect(top.bossMoveKind()).toBe("best");
  });

  it("one boss in bossIds is one boss, as ever (no side)", () => {
    const r = runner(["gingerbread"]);
    expect(r.state.bosses).toBeUndefined();
    expect(r.several()).toBe(false);
    expect(r.sideBosses().map((b) => b.id)).toEqual(["gingerbread"]);
  });
});

describe("several bosses: the Battle Tower's screens (PR 10)", () => {
  it("the view carries every boss on the side for the split bar: each his own name, level and meter, the one to move, who moved last; none with one boss", () => {
    const r = runner(["gingerbread", "clown", "moo"]);
    const side = r.bossView()!.side!;
    expect(side.bosses.map((b) => b.id)).toEqual(["gingerbread", "clown", "moo"]);
    expect(side.bosses.map((b) => b.name)).toEqual(["Ginger", "Boingo the Clown", "Moo & Moon"]);
    expect(side.toMove).toBe(0);
    expect(side.moved).toBe(2);
    expect(side.bosses.every((b) => !("board" in b) && !("side" in b) && typeof b.powers?.rage === "number")).toBe(true);
    expect(runner(["gingerbread"]).bossView()!.side).toBeUndefined();
  });

  it("a floor's game survives a trip through JSON (the solo restore keeps it on the device): restored at any crowd turn, the same match, the same view", async () => {
    let checked = 0;
    const problems: string[] = [];
    await runBattle(battle(["gingerbread", "clown", "moo"], "", 4, 20), null, (r, _fen, who) => {
      if (who !== "crowd") return;
      const snap = r.snapshot();
      const back = MatchRunner.restore(JSON.parse(JSON.stringify(snap)), { settings: r.settings, rng: mulberry32(1), engines: [fakeEngine()], library: [KIT_OPENING] });
      if (JSON.stringify(back.snapshot()) !== JSON.stringify(snap)) problems.push(`snapshot at move ${r.boss!.crowdMoves}`);
      // (Not the boss's last move as the dock names it: the runner's own, not the match's; after a reload the dock says "Your move.")
      const plain = (v: unknown) => JSON.parse(JSON.stringify(v, (k, x) => (k === "lastMove" ? undefined : x)));
      const was = plain(r.bossView());
      const now = plain(back.bossView());
      if (JSON.stringify(now) !== JSON.stringify(was)) problems.push(`view at move ${r.boss!.crowdMoves}: ${diffKeys(was, now).join(", ")}`);
      if (JSON.stringify(back.crowdAllowed()) !== JSON.stringify(r.crowdAllowed())) problems.push(`allowed at move ${r.boss!.crowdMoves}`);
      checked++;
    });
    expect(problems).toEqual([]);
    expect(checked).toBeGreaterThan(8);
  }, 60_000);

  it("audit 2, finding 1: every moment in the queue names the boss who cast it, and the view says who made each of the side's moves", async () => {
    const problems: string[] = [];
    const made = new Map<number, string>();
    let named = 0;
    await runBattle(battle(["gingerbread", "clown", "sawyer"], "", 3, 24), null, (r, _fen, who) => {
      const board = r.boards.get(r.state.boards[0]!)!;
      // (The boss about to move makes the side's next ply.)
      if (who === "boss") made.set(board.history.length, r.boss!.id!);
      if (who !== "crowd") return;
      const view = r.bossView()!;
      const side = view.side!;
      for (const [ply, id] of made) if (ply < board.history.length && side.bosses[side.movers![ply]!]?.id !== id) problems.push(`ply ${ply}: ${id}, the view says ${side.bosses[side.movers![ply]!]?.id}`);
      // (Each moment is one of its own boss's, as his own part of the view has it.)
      for (const e of view.powers!.events) {
        const { boss, ...plain } = e;
        const own = r.sideBosses().find((b) => b.id === boss);
        if (!own || !own.powers!.events.some((x) => JSON.stringify(x) === JSON.stringify(plain))) problems.push(`move ${view.crowdMoves}: ${e.kind} named ${boss}`);
        named++;
      }
    });
    expect(problems).toEqual([]);
    expect(made.size).toBeGreaterThan(12);
    expect(named).toBeGreaterThan(3);
    // (One boss: no side, his events as ever.)
    expect(runner(["gingerbread"]).bossView()!.powers!.events.every((e) => !("boss" in e))).toBe(true);
  }, 60_000);

  it("the Last Stand comes on a tower floor of several too, the test switch's included (Eric, Dec 23, in place of Nov 19's \"no save in tower\")", () => {
    const stand = (patch: Partial<Settings>) => {
      const r = runner(["gingerbread", "clown"], "", 5, patch);
      r.forceLastStand = true;
      const fen = r.boards.get(0)!.fen;
      const scored = [{ move: "e2e4", expected: 0.6, loss: 0 }, { move: "g2g4", expected: 0.2, loss: 0.4 }];
      return (r as unknown as { lastStandFor: (...a: unknown[]) => unknown }).lastStandFor(fen, "g2g4", 0.6, scored, { replies: {} });
    };
    expect(stand({})).toBeDefined();
    expect(stand({ towerFloor: 2 })).toBeDefined();
  });

  it.each([[["gingerbread", "hollow"]], [["gingerbread", "clown"]], [["moo", "sawyer"]]])("the Last Stand sits out on a tower floor while any boss of the side has changed the board, not only the next to move (Eric, Oct 24): %j", async (ids) => {
    const seen = { waiting: 0, sitsOut: 0 };
    // (The kit's battles have the save off: lastStandFrom.)
    await runBattle({ ...battle(ids), patch: { towerFloor: 4, lastStandFromMove: 0, lastStandFrom: DEFAULT_SETTINGS.lastStandFrom } }, null, (r, fen, who) => {
      if (who !== "crowd") return;
      const next = r.boss!;
      if (boardAltered(next, fen) || !r.sideBosses().some((b) => b.id !== next.id && boardAltered(b, fen))) return;
      const open = r.crowdAllowed() ?? legalMoves(fen);
      if (open.length < 2 || next.lastStand || next.barred) return;
      // (A blunder far past the bar: only the board the waiting boss changed can keep him out, as the forced save shows.)
      const [best, played] = [open[0]!, open.at(-1)!];
      const stand = () => (r as unknown as { lastStandFor: (...a: unknown[]) => unknown }).lastStandFor(fen, played, 0.55, [{ move: best, expected: 0.55, loss: 0 }, { move: played, expected: 0.05, loss: 50 }], { replies: {} });
      expect(lastStandDue(50, 0.55, next.crowdMoves, next.kingCharges ?? 0, r.settings)).toBe(true);
      seen.waiting++;
      if (stand() === undefined) seen.sitsOut++;
      r.forceLastStand = true;
      expect(stand()).toBeDefined();
      r.forceLastStand = false;
    });
    expect(seen.waiting).toBeGreaterThan(0);
    expect(seen.sitsOut).toBe(seen.waiting);
  }, 60_000);
});

describe("several bosses: the turn order and the merged layer", () => {
  it("they move in the order dealt, each his own turn; the crowd's moves are limited by every boss's marks at once", async () => {
    const movers: string[] = [];
    let limited = 0;
    const problems: string[] = [];
    await runBattle(battle(["gingerbread", "clown", "sawyer"], "", 3, 24), null, (r, fen, who) => {
      if (who === "boss") movers.push(r.boss!.id!);
      if (who !== "crowd") return;
      // (Every move the side allows is one each boss alone would allow, unless the limits lifted: none was left.)
      const side = r.crowdAllowed();
      if (!side) return;
      limited++;
      for (const b of r.sideBosses()) {
        const own = crowdAllowed(b, fen);
        if (own && side.some((m) => !own.includes(m)) && side.length < legalMoves(fen).length) problems.push(`${b.id} at ${fen}: ${side.filter((m) => !own.includes(m)).join(",")}`);
      }
    });
    expect(problems).toEqual([]);
    expect(limited).toBeGreaterThan(3);
    expect(movers.length).toBeGreaterThan(12);
    expect(movers.slice(0, 9)).toEqual(["gingerbread", "clown", "sawyer", "gingerbread", "clown", "sawyer", "gingerbread", "clown", "sawyer"]);
  }, 60_000);

  it("Sawyer's first move is his own: a pawn's, and it never binds the others' moves while it's due", async () => {
    const others: string[] = [];
    let first: string | null = null;
    await runBattle(battle(["gingerbread", "clown", "sawyer"], "", 99, 12), null, (r, fen, who) => {
      if (who !== "boss" || sideBoss(r, "sawyer").powers?.split) return;
      const mover = r.boss!.id!;
      const allowed = r.bossAllowed() ?? legalMoves(fen);
      if (mover === "sawyer") {
        first = allowed.every((m) => pieceAt(fen, m.slice(0, 2))?.type === "p") ? "pawn" : `not only pawns: ${allowed.join(",")}`;
        return;
      }
      // (While his first move is due, the others may move a piece: his rule isn't theirs.)
      if (!allowed.some((m) => pieceAt(fen, m.slice(0, 2))?.type !== "p")) others.push(`${mover}: ${allowed.join(",")}`);
    });
    expect(first).toBe("pawn");
    expect(others).toEqual([]);
  }, 60_000);

  for (const side of [
    ["gingerbread", "clown", "grex"],
    ["gingerbread", "moo"],
    ["gingerbread", "zebra"],
  ]) {
    it(`one ultimate a turn change, each at his own (${side.join(" + ")}): a boss's ultimate comes as his own turn begins or at his own turn change`, async () => {
      // (Each step the kit watches: a crowd turn dealt, or a boss to move. An ultimate that came since the last step (its ultAt newly
      // set) came at this step's turn change: one a step, and the boss's own: the boss to move when his turn begins (an ultimate his
      // afterCrowdMove brings, Moo's Full Moon, Don Dough's Gold Plate), else the boss whose turn change the crowd's turn is (the next
      // to move), or the one who just moved for an ultimate his move prepares (triggerAtHisTurn).)
      const had = new Map<string, boolean>();
      const wrong: string[] = [];
      const came = new Set<string>();
      // (The floor's quiet around an ultimate off (BOSS_POWERS.ultQuiet.floorWide): the admins' trigger pulled every turn from turn 2 runs
      // one boss's ultimates back to back, and with it on the others would wait all battle. Its own tests: boss-powers.test.ts.)
      await withUltQuiet({ floorWide: false }, () => runBattle(battle(side, "", 2, 30), null, (r, _fen, who) => {
        const now = r.sideBosses().filter((b) => b.powers?.ultAt !== undefined && !had.get(b.id!));
        for (const b of r.sideBosses()) had.set(b.id!, b.powers?.ultAt !== undefined);
        if (now.length > 1) wrong.push(`${now.map((b) => b.id).join(" and ")} at one turn change`);
        const moved = r.state.bosses![r.state.moved ?? 0]!.id;
        for (const b of now) {
          came.add(b.id!);
          const own = who === "boss" ? r.boss!.id : bossRules(b)?.triggerAtHisTurn ? moved : r.sideBosses()[0]!.id;
          if (own !== b.id) wrong.push(`${b.id}'s ultimate came at ${own}'s ${who === "boss" ? "turn" : "turn change"}`);
        }
      }));
      expect(wrong).toEqual([]);
      expect([...came].sort()).toEqual([...side].sort());
    }, 60_000);
  }

  it("Hollow's second move holds no ultimate: the boss after him gets his ultimate's step at the turn change after Hollow's move", async () => {
    let pulled = 0;
    const held: string[] = [];
    // (The floor's quiet around an ultimate off (floorWide): with it on, Ginger's trigger pulled during Lights out rightly waits for its
    // window to end, which isn't what this checks.)
    await withUltQuiet({ floorWide: false }, () => runBattle(battle(["hollow", "gingerbread"], "lightsout", 99, 24), null, (r, _fen, who) => {
      const ginger = sideBoss(r, "gingerbread");
      // (Ginger's trigger, pulled as Hollow plays the move his second move follows: due at the turn change after it, Ginger's.)
      if (who === "boss" && !pulled && r.boss!.id === "hollow" && r.boss!.powers?.lightsOut?.extra === "due" && ginger.powers?.ultAt === undefined) pulled += r.triggerUltimate() ? 1 : 0;
      // (The crowd's turn after Hollow's move and his second: its turn change is the next boss's in the order, Ginger's.)
      const own = r.state.bosses![((r.state.moved ?? 0) + 1) % 2]!.id;
      if (who === "crowd" && pulled && own === "gingerbread") {
        if (ginger.powers?.ultNext) held.push(`turn ${ginger.powers.turn}: Ginger's trigger held at his own turn change`);
        if (r.boss!.id !== "gingerbread") held.push(`turn ${ginger.powers?.turn}: the crowd's turn read from ${r.boss!.id}, not Ginger`);
      }
    }));
    expect(pulled).toBe(1);
    expect(held).toEqual([]);
  }, 60_000);

  it("each meter fills at BATTLE_TOWER.rageScale of its speed (2 bosses 75%, 3 bosses 60%); the bar reads the same rates", () => {
    expect(BATTLE_TOWER.rageScale).toEqual([1, 0.75, 0.6]);
    expect(sideRates(BOSS_POWERS, ["gingerbread"])).toBe(BOSS_POWERS);
    expect(sideRates(BOSS_POWERS, ["gingerbread", "clown"]).rageSpeed.gingerbread).toBeCloseTo(BOSS_POWERS.rageSpeed.gingerbread! * 0.75);
    expect(sideRates(BOSS_POWERS, ["gingerbread", "clown", "moo"]).rageSpeed.moo).toBeCloseTo((BOSS_POWERS.rageSpeed.moo ?? 1) * 0.6);
    const r = runner(["gingerbread", "clown"]);
    const b = { ...r.boss!, powers: { ...r.boss!.powers!, charge: 40 } };
    expect(rageOf(b, sideRates(BOSS_POWERS, ["gingerbread", "clown"]))).toBeCloseTo(rageOf(b)! * 0.75);
  });
});

describe("several bosses: Folio's Crease line asked at the floor's rates (audit 1, finding 3)", () => {
  /** Folio to move after your first move, his meter set to `full` times full at the one-boss speed as your next turn begins. */
  async function folioAt(order: readonly string[], full: number) {
    const r = runner(order);
    r.deal();
    await r.score(new Map([["h0", { move: "e2e4", thinkMs: 1000 }]]));
    expect(r.bossToMove() && r.boss!.id).toBe("folio");
    const p = r.boss!.powers!;
    // (creaseDue's own sum: the meter gathered, plus this crowd move's tick, times his speed.)
    const charge = (full * BOSS_POWERS.rageFull) / rageSpeedOf("folio") - rageTick(p.judged);
    r.state.boss = { ...r.boss!, powers: { ...p, charge, lost: 0, rageUsed: 0 } };
    return r;
  }

  it("a meter full at the one-boss speed but not at the floor's (75% with two, 60% with three): no line search", async () => {
    // (Alone: full, the line is wanted. The one-boss case is unchanged.)
    expect((await folioAt(["folio"], 1.2)).creaseAsk()).not.toBeNull();
    expect((await folioAt(["folio", "gingerbread"], 1.2)).creaseAsk()).toBeNull();
    expect((await folioAt(["folio", "gingerbread", "moo"], 1.5)).creaseAsk()).toBeNull();
    // (Full at the floor's own rates: wanted, as his step will warn.)
    expect((await folioAt(["folio", "gingerbread"], 1.2 / 0.75)).creaseAsk()).not.toBeNull();
    expect((await folioAt(["folio", "gingerbread", "moo"], 1.2 / 0.6)).creaseAsk()).not.toBeNull();
    expect(BATTLE_TOWER.rageScale.slice(1, 3)).toEqual([0.75, 0.6]);
  });
});

describe("several bosses: each boss's own turn, and every move reaching every boss (the review of PR #808)", () => {
  recordedGames();
  it("Smudgy's forced moves are his own: the boss to move before him is never held to one, and his Camouflage isn't worn down by the others' turns", async () => {
    const held: string[] = [];
    let smudgy: BossState | null = null;
    await runBattle(battle(["gingerbread", "smudgy"], "", 99, 24), null, (r, _fen, who) => {
      smudgy = sideBoss(r, "smudgy");
      const due = smudgy.powers?.camo?.due;
      if (who === "boss" && r.boss!.id !== "smudgy" && due && r.bossAllowed()?.join() === due) held.push(`${r.boss!.id} held to ${due}`);
    });
    expect(held).toEqual([]);
    const camo = (smudgy as BossState | null)?.powers?.camo;
    expect(camo?.missed).toBe(0);
    expect(camo?.off).toBeUndefined();
    expect(camo?.swap).toBeTruthy();
  }, 60_000);

  it("another boss may step Smudgy's hidden rook as a pawn would (the disguise binds the side), and his rook is followed", async () => {
    const r = runner(["gingerbread", "smudgy"], "", 5, { bossPaintTest: 1 });
    expect(sideBoss(r, "smudgy").powers?.camo?.square).toBe("d7");
    r.deal();
    await r.score(new Map([["h0", { move: "a2a3", thinkMs: 1000 }]]));
    expect(r.boss!.id).toBe("gingerbread");
    expect(r.bossAllowed() ?? legalMoves(r.boards.get(0)!.fen)).toContain("d7d6");
    r.applyBossMove("d7d6");
    const camo = sideBoss(r, "smudgy").powers!.camo!;
    expect(camo.square).toBe("d6");
    expect(sideTracked(sideBoss(r, "smudgy"))).toEqual([["hidden rook", "d6"]]);
    // (The crowd's board masks the rook where it stands now, and the move's name gives it away no more than Smudgy's own would.)
    expect(r.bossView()?.powers?.camo?.square).toBe("d6");
    expect(r.bossView()?.lastMove?.san).toBe("d6");
  });

  it("another boss's rook move of Smudgy's hidden rook ends the disguise, as his own would: the rook shows, with his unmasking (Nov 27)", async () => {
    // (?paint=1: the swap long past, so the rook may strike; Grex slides it d7-e7, as his engine did on main's run of #1006.)
    const r = runner(["grex", "smudgy"], "", 5, { bossPaintTest: 1 });
    r.deal();
    await r.score(new Map([["h0", { move: "c2c3", thinkMs: 1000 }]]));
    expect(r.boss!.id).toBe("grex");
    r.applyBossMove("d7e7");
    expect(sideBoss(r, "smudgy").powers!.camo).toMatchObject({ square: null, reveal: { square: "e7", how: "move", from: "d7" } });
    expect(sideTracked(sideBoss(r, "smudgy"))).toEqual([]);
    expect(r.bossView()?.powers?.events).toContainEqual(expect.objectContaining({ kind: "unmask", square: "e7", squares: ["d7", "e7"], reveal: "move", boss: "smudgy" }));
  });

  it("the test switch ?paint on a shared floor: the other boss never moves the hidden rook (the e2e's square stays Smudgy's); off it, he may", async () => {
    const r = runner(["grex", "smudgy"], "", 5, { bossPaintTest: 1 });
    r.deal();
    await r.score(new Map([["h0", { move: "c2c3", thinkMs: 1000 }]]));
    const fen = r.boards.get(0)!.fen;
    const allowed = (r as unknown as { paintHeld(fen: string): string[] | null }).paintHeld(fen)!;
    expect(legalMoves(fen)).toContain("d7e7");
    expect(allowed.length).toBeGreaterThan(0);
    expect(allowed.filter((m) => m.startsWith("d7"))).toEqual([]);
    expect(allowed).toEqual(legalMoves(fen).filter((m) => !m.startsWith("d7")));
    // (A battle without the switch: as bossAllowed says.)
    const plain = runner(["grex", "smudgy"]);
    expect((plain as unknown as { paintHeld(fen: string): string[] | null }).paintHeld(plain.boards.get(0)!.fen)).toEqual(plain.bossAllowed());
  });


  for (const partner of ["zebra", "sawyer", "gingerbread"]) {
    it(`Folio's Revision (with ${partner}): the crowd move it crosses out reaches no other boss (his hooks, his judged numbers)`, async () => {
      // (The others' powers as the crowd's turn was dealt, and as the bosses' turn begins after a Revision: the same.)
      let dealt = new Map<string, string>();
      let revisions = 0;
      const changed: string[] = [];
      const others = (r: MatchRunner) => r.sideBosses().filter((b) => b.id !== "folio");
      const key = (b: BossState) => JSON.stringify({ ...b.powers, events: undefined });
      await runBattle(battle(["folio", partner], "revision", 99, 24), null, (r, _fen, who) => {
        if (who === "crowd") dealt = new Map(others(r).map((b) => [b.id!, key(b)]));
        const rev = sideBoss(r, "folio").powers?.folio?.revision;
        if (who !== "boss" || r.boss!.id !== "folio" || rev?.at !== r.boss!.crowdMoves || rev.move) return;
        revisions++;
        for (const b of others(r)) if (key(b) !== dealt.get(b.id!)) changed.push(`${b.id} at crowd move ${r.boss!.crowdMoves}`);
      });
      expect(revisions).toBeGreaterThan(0);
      expect(changed).toEqual([]);
    }, 60_000);
  }

  // (The delta review's repros: a move of Folio's moved a piece another boss tracks, and the crowd's reply drew a Revision.)
  for (const [order, seed] of [[["sawyer", "folio"], 12], [["folio", "smudgy"], 5], [["folio", "smudgy"], 37], [["folio", "alfil"], 2]] as const) {
    it(`Folio's Revision never crosses out a move of Folio's another boss's trackers followed (${order.join(" + ")}, seed ${seed}): his trackers stay true`, async () => {
      let tracked: string[] = [];
      let reached = 0;
      let after = false;
      const crossed: string[] = [];
      const others = (r: MatchRunner) => r.sideBosses().filter((b) => b.id !== "folio");
      const run = await runBattle({ ...battle([...order], "revision", 99, 24), seed }, null, (r, _fen, who) => {
        const board = r.boards.get(0)!;
        const rev = sideBoss(r, "folio").powers?.folio?.revision;
        if (who === "crowd" && r.state.bosses![r.state.moved!]!.id === "folio") {
          // (Folio's move just played: did it move a piece another boss tracks?)
          after = tracked.includes(board.history.at(-1)?.slice(0, 2) ?? "");
          if (after) reached++;
        }
        if (who !== "boss" || r.boss!.id !== "folio") return;
        if (rev?.at === r.boss!.crowdMoves && !rev.move && after) crossed.push(`${rev.moves.join(" ")} at crowd move ${r.boss!.crowdMoves}`);
        after = false;
        tracked = others(r).flatMap((b) => sideTracked(b).map(([, sq]) => sq));
      });
      expect(run.failures).toEqual([]);
      expect(reached).toBeGreaterThan(0);
      expect(crossed).toEqual([]);
    }, 60_000);
  }
});

describe("several bosses: an ultimate that can't wait (BossRules.ultimateNow; Chandy's last chance until Nov 26; audit 1, finding 2)", () => {
  /** Scholar's mate against him, the bosses' moves played as given (seed 5): Qxf7# open as the crowd's turn 4 begins. */
  async function scholars(order: readonly string[], each?: (r: MatchRunner, k: number) => void) {
    const r = runner(order);
    const crowd = ["e2e4", "f1c4", "d1h5"];
    const boss = ["e7e5", "b8c6", "g8f6"];
    for (let k = 0; k < 3; k++) {
      r.deal();
      await r.score(new Map([["h0", { move: crowd[k]!, thinkMs: 1000 }]]));
      expect(r.boards.get(0)!.history.at(-1), `the crowd's move ${k + 1}`).toBe(crowd[k]);
      each?.(r, k);
      r.applyBossMove(boss[k]!);
    }
    return { r, chandy: sideBoss(r, "chandy") };
  }

  // (Every order the audit tried: alone, Chandy first or second of two, each place of three.)
  for (const order of [["chandy"], ["timber", "chandy"], ["zebra", "chandy"], ["chandy", "timber"], ["chandy", "zebra"], ["chandy", "timber", "zebra"], ["timber", "zebra", "chandy"], ["timber", "chandy", "zebra"]]) {
    it(`${order.join(" + ")}: a mate in one as your turn begins brings no Dodge (the last chance went, Nov 26); your mate: alone, his Dodge first; on a floor of several, a mate`, async () => {
      const { r, chandy } = await scholars(order);
      expect(legalMoves(r.boards.get(0)!.fen)).toContain("h5f7");
      expect(chandy.powers!.events.map((e) => e.kind)).not.toContain("dodge");
      expect(chandy.powers!.events.map((e) => e.kind)).not.toContain("warn");
      expect(chandy.powers!.ultAt).toBeUndefined();
      r.deal();
      await r.score(new Map([["h0", { move: "h5f7", thinkMs: 1000 }]]));
      const alone = order.length === 1;
      expect(dueKind(r) === "dodge").toBe(alone);
      expect(r.stageComplete()).toBe(!alone);
      while (dueKind(r) === "dodge") {
        const d = r.boss!.powers!.chandy!.dodge!;
        landDue(r, "dodge", { h0: d.rounds[d.results.length]!.safe });
      }
      expect(r.stageComplete()).toBe(true);
      expect(r.finishBossBattle()).toBe("crowd");
    });
  }

  it("an ultimate prepared by the move just played still comes with it (Wrangler's line-up is on the board), the others waiting", async () => {
    // (Chandy's hook and ultimate stood in for: his ultimate can't wait exactly at the turn change Wrangler's line-up was made for.)
    const rules = bossRules({ id: "chandy" })!;
    const { ultimateNow, ultimate } = rules;
    let runner: MatchRunner | null = null;
    let now = false;
    const lineUp = (turn: number) => !!runner?.sideBosses().some((b) => b.id === "pig" && b.powers?.showdown?.turn === turn && b.powers.ultAt === undefined);
    rules.ultimateNow = (_p, t) => (now = lineUp(t.turn));
    rules.ultimate = (next, t) => {
      if (!now) return false;
      next.ultAt = t.turn;
      t.events.push({ kind: "dodge", turn: t.turn });
      return true;
    };
    const both: string[][] = [];
    try {
      await runBattle(battle(["pig", "gingerbread", "chandy"], "showdown", 99, 24), null, (r, _fen, who) => {
        runner = r;
        if (who !== "crowd") return;
        const kinds = r.sideBosses().map((b) => (b.powers?.events ?? []).filter((e) => e.turn === b.powers!.turn).map((e) => e.kind));
        if (kinds.some((k) => k.includes("dodge"))) both.push(r.sideBosses().map((b, i) => `${b.id}: ${kinds[i]!.join(" ")}`));
      });
    } finally {
      rules.ultimateNow = ultimateNow;
      rules.ultimate = ultimate;
    }
    expect(both.length).toBe(1);
    expect(both[0]!.find((x) => x.startsWith("pig:"))).toMatch(/showdown/);
    expect(both[0]!.find((x) => x.startsWith("gingerbread:"))).not.toMatch(/warn|blizzard/);
  }, 60_000);
});

describe("several bosses: the design's out-of-turn rules", () => {
  recordedGames();
  it("Hollow's second move (Lights out failed): his turn again before the next boss's, then the order goes on", async () => {
    const movers: string[] = [];
    const run = await runBattle(battle(["hollow", "gingerbread"], "lightsout", 2, 24), null, (r, _fen, who) => {
      if (who === "boss") movers.push(r.boss!.id!);
    });
    expect(run.played.lightsout ?? 0).toBeGreaterThan(0);
    expect(run.played.extra ?? 0).toBeGreaterThan(0);
    // (The order never broke: his extra move isn't a turn of the side's.)
    for (let i = 1; i < movers.length; i++) expect(movers[i], `move ${i}`).not.toBe(movers[i - 1]);
  }, 60_000);

  it("Folio's Revision crosses out only its own move, and its move again comes out of turn", async () => {
    const movers: { id: string; out: boolean }[] = [];
    const run = await runBattle(battle(["gingerbread", "folio"], "revision", 99, 24), null, (r, _fen, who) => {
      if (who === "boss") movers.push({ id: r.boss!.id!, out: (r.boss!.powers?.folio?.revision?.at ?? -1) === r.boss!.crowdMoves && !r.boss!.powers?.folio?.revision?.move });
    });
    expect(run.events.has("revision")).toBe(true);
    const replay = movers.findIndex((m) => m.out);
    expect(replay).toBeGreaterThan(0);
    // (Folio moved, Revision took its move and the crowd's back, and Folio moves again; then Ginger, as the order goes on.)
    expect(movers[replay]!.id).toBe("folio");
    expect(movers[replay - 1]!.id).toBe("folio");
    expect(movers[replay + 1]?.id).toBe("gingerbread");
  }, 60_000);

  it("a tower floor of several: a boss in BATTLE_TOWER.noUltimate (Wrangler, Eric, Nov 20) never casts his ultimate, his meter empty and dimmed all floor; alone on a floor, or off the tower, he does, once", async () => {
    expect(BATTLE_TOWER.noUltimate).toContain("pig");
    for (const id of BATTLE_TOWER.noUltimate) {
      // (His ultimate's test switch and the admins' trigger pulled from turn 2: still nothing on a floor of two.)
      const test = id === "pig" ? "showdown" : "ultimate";
      const meters: string[] = [];
      const k: KitBattle = { ...battle([id, id === "gingerbread" ? "clown" : "gingerbread"], test, 2, 20), patch: { towerFloor: 2 } };
      const run = await runBattle(k, null, (r) => {
        const b = sideBoss(r, id);
        expect(b.powers!.noUlt).toBe(true);
        expect(b.powers!.ultAt).toBeUndefined();
        // (The view, what every screen draws: his meter at 0, held (dimmed), marked off.)
        const mine = r.bossView()!.side!.bosses.find((x) => x.id === id)!;
        meters.push(`${mine.powers!.rage}:${mine.powers!.paused}:${mine.powers!.noUlt}:${rageOf(b)}`);
      });
      expect(run.failures).toEqual([]);
      expect(run.events.has(id === "pig" ? "showdown" : "warn")).toBe(false);
      expect(new Set(meters)).toEqual(new Set(["0:true:true:0"]));
    }
    // (Alone on a tower floor (Eric: "if wrangler is solo in battle tower he fires his ult off still"), and off the tower: his showdown
    // comes, once a battle, the trigger pulled every turn.)
    // (Off the tower on a floor of two, the floor's quiet around an ultimate off (floorWide): the trigger pulled every turn runs Ginger's
    // blizzards back to back, and with it on Wrangler would wait all battle.)
    for (const k of [{ ...battle(["pig"], "showdown", 2, 30), bosses: undefined, patch: { towerFloor: 1 } }, battle(["pig", "gingerbread"], "showdown", 2, 30)] as KitBattle[]) {
      let most = 0;
      const run = await withUltQuiet({ floorWide: false }, () =>
        runBattle(k, null, (r) => {
          const b = r.several() ? sideBoss(r, "pig") : r.boss!;
          expect(b.powers!.noUlt).toBeUndefined();
          most = Math.max(most, b.powers!.ults ?? 0);
        }),
      );
      expect(run.events.has("showdown")).toBe(true);
      expect(most).toBe(1);
    }
  }, 180_000);

  it("Wrangler's reply to the showdown's duel is the side's very next move, out of turn; the order then goes on after him", async () => {
    const movers: string[] = [];
    const run = await runBattle(battle(["pig", "gingerbread"], "showdown", 99, 24), null, (r, _fen, who) => {
      if (who === "boss") movers.push(r.boss!.id!);
    });
    expect(run.events.has("showdown")).toBe(true);
    const twice = movers.findIndex((m, i) => i > 0 && m === "pig" && movers[i - 1] === "pig");
    expect(twice).toBeGreaterThan(0);
    expect(movers[twice + 1]).toBe("gingerbread");
    // (Only there: every other move in the order dealt.)
    expect(movers.filter((m, i) => i > 0 && m === movers[i - 1]).length).toBe(1);
  }, 60_000);
});

describe("several bosses: one primary for the powers that add pieces (BATTLE_TOWER.addsPieces; Eric, Nov 20)", () => {
  /** What each listed boss's power has added this battle, read from his own part (a balloon even put on Babur's pump counts). */
  const addedBy = (b: BossState): boolean => {
    const p = b.powers!;
    if (b.id === "tiger") return (p.balloon?.placed ?? 0) > 0;
    if (b.id === "timber") return (p.workshop?.drops ?? 0) > 0;
    if (b.id === "zebra") return (p.zebra?.drops ?? 0) > 0;
    if (b.id === "sawyer") return !!p.split?.square;
    if (b.id === "gardener") return (p.garden?.water?.rolled ?? []).some(grows);
    if (b.id === "bramble") return (p.bramble?.sent ?? 0) > 0;
    throw new Error(`no reading for ${b.id}: a boss added to BATTLE_TOWER.addsPieces needs one here`);
  };
  // (Every power early: Babur's balloons ready as they go on, ten seeds at each of Puddles' waterings, the admins' trigger from turn 2.)
  const fast: Partial<Settings> = { bossStageTest: 4, bossSeedTest: 10 };

  it("the deal: on a tower floor only the first listed boss in turn order keeps it (not the first boss), whoever else is there; one listed, a lone floor or off the tower: none off; a restored battle keeps it", () => {
    expect(BATTLE_TOWER.addsPieces).toEqual(["tiger", "gardener", "timber", "zebra", "sawyer", "bramble"]);
    const offOf = (r: MatchRunner) => r.sideBosses().map((b) => `${b.id}:${!!b.powers!.noAdd}`);
    expect(offOf(runner(["moo", "zebra", "tiger"], "", 5, { towerFloor: 3 }))).toEqual(["moo:false", "zebra:false", "tiger:true"]);
    expect(offOf(runner(["sawyer", "gardener", "timber"], "", 5, { towerFloor: 4 }))).toEqual(["sawyer:false", "gardener:true", "timber:true"]);
    expect(offOf(runner(["moo", "tiger"], "", 5, { towerFloor: 2 }))).toEqual(["moo:false", "tiger:false"]);
    expect(offOf(runner(["gardener", "tiger"]))).toEqual(["gardener:false", "tiger:false"]);
    for (const id of BATTLE_TOWER.addsPieces) expect(runner([id], "", 5, { towerFloor: 1 }).boss!.powers!.noAdd).toBeUndefined();
    // (The view every screen draws, and a battle saved and restored: still off.)
    const r = runner(["gardener", "tiger"], "", 5, { towerFloor: 2 });
    expect(r.bossView()!.side!.bosses.map((b) => `${b.id}:${!!b.powers!.noAdd}`)).toEqual(["gardener:false", "tiger:true"]);
    const back = MatchRunner.restore(JSON.parse(JSON.stringify(r.snapshot())), { settings: r.settings, rng: mulberry32(1), engines: [fakeEngine()], library: [KIT_OPENING] });
    expect(sideBoss(back, "tiger").powers!.noAdd).toBe(true);
    expect(sideBoss(back, "gardener").powers!.noAdd).toBeUndefined();
  });

  // (The quiet around an ultimate off (BOSS_POWERS.ultQuiet): these battles pull the trigger every turn from turn 2, which with the quiet on
  // holds every power that adds a piece all battle.)
  it("each listed boss behind another listed one on a tower floor never adds a piece in a played battle (the primary still does); off the tower, the same battle, both do; alone on a floor, his own power is on", () => withUltQuiet({ on: false }, addsPieces), 240_000);
  async function addsPieces() {
    for (const id of BATTLE_TOWER.addsPieces) {
      // (Babur first, but behind Puddles: Eric's own pair, both ways round.)
      const primary = id === "tiger" ? "gardener" : "tiger";
      const added: Record<string, Set<string>> = { tower: new Set(), off: new Set() };
      for (const where of ["tower", "off"] as const) {
        const k: KitBattle = { ...battle([primary, id], "", 2, 30), patch: { ...fast, ...(where === "tower" ? { towerFloor: 2 } : {}) } };
        const run = await runBattle(k, null, (r) => {
          for (const b of r.sideBosses()) {
            expect(b.powers!.noAdd, `${b.id} on ${where}`).toBe(where === "tower" && b.id === id ? true : undefined);
            if (addedBy(b)) added[where]!.add(b.id!);
          }
        });
        expect(run.failures).toEqual([]);
      }
      expect([...added.tower!], `${primary} + ${id} on a tower floor`).toEqual([primary]);
      expect(added.off!.has(primary) && added.off!.has(id), `${primary} + ${id} off the tower: ${[...added.off!]}`).toBe(true);
    }
    // (Alone on a floor: Babur's balloons and Puddles' grown pieces, Eric's pair, as anywhere.)
    for (const id of ["tiger", "gardener"]) {
      let seen = false;
      await runBattle({ ...battle([id], "", 2, 30), bosses: undefined, patch: { ...fast, towerFloor: 1 } }, null, (r) => {
        expect(r.boss!.powers!.noAdd).toBeUndefined();
        seen ||= addedBy(r.boss!);
      });
      expect(seen, `${id} alone on a floor`).toBe(true);
    }
  }
});

describe("several bosses: a tower floor of three, one ultimate each (BATTLE_TOWER.ultsOnFloorOf; Eric, Nov 22)", () => {
  const apart = (a: string, b: string) => BATTLE_TOWER.apart.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  /**
   * Every boss the tower deals (towerPool), and the bosses with powers still to come to it (not the hidden ones: Timber, Dash, Don
   * Dough, Chandy, whose own caps are higher than one or the same), in floors of three BATTLE_TOWER.apart allows: each boss in one
   * at least, the last filled from the first.
   */
  const trios = (): string[][] => {
    const hidden = new Set(hiddenBosses().map((b) => b.id));
    // (Never a boss of his own floors, the Stranger: he fights alone there, BATTLE_TOWER.bossFloors, and never shares a floor.)
    const own = new Set(Object.values(BATTLE_TOWER.bossFloors));
    // (Nor a dungeon's own boss, Santa, Dec 18: met alone at his dungeon's end, never on a floor.)
    const ids = [...new Set([...towerPool(), ...kitBosses().filter((d) => !d.dungeon).map((d) => d.id).filter((id) => !hidden.has(id) && !own.has(id))])];
    const left = [...ids];
    const out: string[][] = [];
    while (left.length) {
      const t = [left.shift()!];
      for (const id of [...left]) if (t.length < 3 && !t.some((x) => apart(x, id))) left.splice(left.indexOf(id), 1) && t.push(id);
      for (const id of ids) if (t.length < 3 && !t.includes(id) && !t.some((x) => apart(x, id))) t.push(id);
      out.push(t);
    }
    return out;
  };
  // (The admins' trigger pulled every turn from turn 2, for every boss: each one's ultimate as soon and as often as it can come.)
  const floor = (t: string[], patch: Partial<Settings>): KitBattle => ({ boss: t[0]!, bosses: t, seed: 11, side: "w", test: "", triggerFrom: 2, strikes: [], maxMoves: 40, opening: KIT_OPENING, patch });

  it("the deal: on a floor of three every boss's powers carry ultMax 1 (the view every screen draws, a restored battle); a floor of two, a lone floor and off the tower: none", () => {
    expect(BATTLE_TOWER.ultsOnFloorOf).toEqual({ 3: 1 });
    const capOf = (r: MatchRunner) => r.sideBosses().map((b) => `${b.id}:${b.powers!.ultMax}`);
    const r = runner(["smudgy", "moo", "gardener"], "", 5, { towerFloor: 4 });
    expect(capOf(r)).toEqual(["smudgy:1", "moo:1", "gardener:1"]);
    expect(r.bossView()!.side!.bosses.map((b) => `${b.id}:${b.powers!.ultMax}`)).toEqual(["smudgy:1", "moo:1", "gardener:1"]);
    const back = MatchRunner.restore(JSON.parse(JSON.stringify(r.snapshot())), { settings: r.settings, rng: mulberry32(1), engines: [fakeEngine()], library: [KIT_OPENING] });
    expect(capOf(back)).toEqual(["smudgy:1", "moo:1", "gardener:1"]);
    expect(capOf(runner(["smudgy", "moo"], "", 5, { towerFloor: 2 }))).toEqual(["smudgy:undefined", "moo:undefined"]);
    expect(capOf(runner(["smudgy", "moo", "gardener"]))).toEqual(["smudgy:undefined", "moo:undefined", "gardener:undefined"]);
    expect(runner(["smudgy"], "", 5, { towerFloor: 1 }).boss!.powers!.ultMax).toBeUndefined();
    expect(runner(["smudgy", "moo"], "", 5, { towerFloor: 2 }).bossView()!.side!.bosses.some((b) => "ultMax" in b.powers!)).toBe(false);
  });

  it("every tower boss on a floor of three, the trigger pulled every turn: none ults twice; after his one, his meter empty, dimmed and not charging, the trigger refused; off the tower the same floors ult again and again", async () => {
    const all = trios();
    expect(all.flat()).toEqual(expect.arrayContaining(towerPool()));
    const once = new Set<string>();
    for (const t of all) {
      const most: Record<string, number> = {};
      const run = await runBattle(floor(t, { towerFloor: 3 }), null, (r, _fen, who) => {
        for (const b of r.sideBosses()) {
          const p = b.powers!;
          expect(p.ultMax, b.id).toBe(1);
          expect(p.ults ?? 0, `${b.id} on ${t.join(" + ")}`).toBeLessThanOrEqual(1);
          most[b.id!] = Math.max(most[b.id!] ?? 0, p.ults ?? 0);
          if (!p.ults || p.ultAt !== undefined || who !== "crowd") continue;
          // (His one has come and its effect is over: what every screen draws, his meter, and the trigger.)
          const v = r.bossView()!.side!.bosses.find((x) => x.id === b.id)!.powers!;
          expect(`${b.id}:${v.rage}:${v.paused}:${v.warned}:${v.ultNext}:${p.warnAt}`).toBe(`${b.id}:0:true:false:false:undefined`);
          expect(rageNow(p, rageSpeedOf(b.id), BOSS_POWERS), b.id).toBe(0);
          expect(triggerUltimate(b).ok, b.id).toBe(false);
        }
      });
      expect(run.failures).toEqual([]);
      for (const [id, n] of Object.entries(most)) if (n) once.add(id);
      // (The same floor off the tower, every boss's own cap: some boss ults again, so the cap above is what held them.)
      const off: Record<string, number> = {};
      const free = await runBattle(floor(t, {}), null, (r) => {
        for (const b of r.sideBosses()) off[b.id!] = Math.max(off[b.id!] ?? 0, b.powers!.ults ?? 0);
      });
      expect(free.failures).toEqual([]);
      expect(Math.max(...Object.values(off)), `${t.join(" + ")} off the tower: ${JSON.stringify(off)}`).toBeGreaterThanOrEqual(2);
    }
    // (Every boss had his one, but those whose ultimate is off on a shared floor: Wrangler, BATTLE_TOWER.noUltimate.)
    expect([...once].sort()).toEqual(all.flat().filter((id, i, a) => a.indexOf(id) === i && !BATTLE_TOWER.noUltimate.includes(id)).sort());
  }, 240_000);
});
