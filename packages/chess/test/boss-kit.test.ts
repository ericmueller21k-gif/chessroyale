import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOSS_ROSTER, mulberry32, type BossState, type PowerEvent } from "@chessroyale/core";
import { MatchRunner, applyMove, type BossStep, type StepWhen, birdieTurnMs, bossRules, bigboyTurnMs, boardEnd, bossShowMs, bossTurnHoldMs, bossTurnShowMs, chandyTurnMs, folioTurnMs, fullMoonMs, gingerTurnMs, keptEnPassant, landCheck, landedEarlyMs, legalMoves, popOffMs, sanLineToUci, sawyerTurnMs, smudgyTurnMs, START_FEN, strangerTurnMs, zebraTurnMs } from "../src/index.ts";
import { KIT_FIRST_MOVE, KIT_OPENING, PROMOTION_OPT_OUT, RUNNER_STEPS, StockfishMoves, epKept, fakeEngine, kitBattles, kitBosses, kitSettings, newPromotions, positionProblems, quickSearches, runBattle, unknownSteps, type KitBattle } from "./boss-kit-lib.ts";

/**
 * The shared boss test kit (Oct 18; docs/decisions/2026-10-18-boss-test-kit.md): every boss in BOSS_ROSTER, hidden
 * ones included, read from the roster so a new boss is covered with no edit here. Three short seeded battles each (his
 * passive switched on early, crowd White; his ultimate switched on early and the admins' trigger pulled again and
 * again, crowd Black; the stress start, the trigger from the first turn, crowd White; the God King's strike called now
 * and then), cheap legal moves for the crowd, a stand-in engine for the boss, and Stockfish 19's own move list as the
 * referee. After every step, the invariants in
 * `boss-kit-lib.ts` (a position Stockfish plays, chess.js's moves equal Stockfish's, a move for whoever is to move,
 * the replay, no instant queen from a power, a power's win over a draw, its moments before the result).
 */

/** Crowd moves a battle at most (a short fuzz: the whole file stays well under a minute). */
const MAX_MOVES = 20;
/** More seeds of each battle, for a deeper run by hand: `KIT_SEEDS=5 npx vitest run packages/chess/test/boss-kit.test.ts`. */
const EXTRA = Number(process.env.KIT_SEEDS ?? 0);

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

describe("the boss kit: its own ground", () => {
  it("covers every boss in the roster with powers, hidden ones too", () => {
    const ids = kitBosses().map((d) => d.id);
    expect(ids).toEqual(BOSS_ROSTER.filter((d) => d.powers).map((d) => d.id));
    expect(ids).toContain("recluse");
  });

  it("the match runner has no step of its own: each method that names one is its steps' own, the strike, or an alias of a boss's step", () => {
    expect(unknownSteps(), `put these on their boss's sheet (BossRules.steps), where the kit plays them with no edit: ${unknownSteps().join(", ")}`).toEqual([]);
    const kinds = new Set(kitBosses().flatMap((d) => bossRules({ id: d.id })?.steps?.map((x) => x.kind) ?? []));
    for (const [name, kind] of Object.entries(RUNNER_STEPS)) if (kind) expect(kinds.has(kind), `${name}: no boss has a "${kind}" step`).toBe(true);
    // (The ones that are no boss's step: the step API's own and the strike, exactly; a new hand-written `…Due` goes on a sheet.)
    const own = Object.entries(RUNNER_STEPS).filter(([, kind]) => kind === null).map(([name]) => name);
    expect(own.sort()).toEqual(["applyStep", "begunStep", "bossKillDue", "dueStep", "landStep", "nextStep", "playStep", "runStep", "startStep"]);
    // (Every step on a sheet comes at a moment the driver plays: his turn, the crowd's turn, or the crowd's pick.)
    for (const d of kitBosses()) for (const x of bossRules({ id: d.id })?.steps ?? []) expect(["hisTurn", "crowdTurn", "crowdPick"], `${d.id}'s ${x.kind}`).toContain(x.when);
  });

  // (A step whose apply(null) never marks it done for the turn: the kit fails it, at his turn and at the crowd's, plain or timed. One that
  // changes the match each time it plays (an event more) is a timed one's next round, until the cap. The review of #1081, should-fix 1.)
  const stuck = (when: StepWhen, how: "plain" | "timed" | "rounds"): BossStep => ({
    kind: "stuck",
    when,
    due: (b) => (b.state.boss?.crowdMoves ?? 0) >= 2,
    apply: (b) => {
      const boss = b.state.boss!;
      if (how === "rounds") b.state = { ...b.state, boss: { ...boss, powers: { ...boss.powers!, events: [...boss.powers!.events, { kind: "stuck", turn: boss.powers!.turn } as unknown as PowerEvent] } } };
      return null;
    },
    ...(how === "plain" ? {} : { timed: { inputs: "misses" as const, timeline: () => ({ total: 0 }), standIn: () => ({}) } }),
  });
  const cases = [
    { when: "hisTurn", how: "plain", why: "offered again right after it played" },
    { when: "crowdTurn", how: "plain", why: "offered again right after it played" },
    { when: "crowdTurn", how: "timed", why: "offered again right after it played" },
    { when: "hisTurn", how: "rounds", why: "still due after 12 steps in a row" },
    { when: "crowdTurn", how: "rounds", why: "still due after 12 steps in a row" },
  ] as const;
  for (const t of cases) {
    it(`a ${t.how} step at ${t.when === "hisTurn" ? "his turn" : "the crowd's turn"} that never clears fails the kit (${t.why})`, async () => {
      const rules = bossRules({ id: "moo" })!;
      const kept = rules.steps;
      rules.steps = [stuck(t.when, t.how)];
      try {
        const k: KitBattle = { ...kitBattles(kitBosses().find((d) => d.id === "moo")!, 12)[0]!, strikes: [] };
        const run = await runBattle(k, null);
        expect(run.failures.filter((f) => f.includes("the stuck step never clears")).map((f) => f.slice(f.indexOf("the stuck step"))), run.failures.join("\n")).toEqual([`the stuck step never clears (${t.why}): its due must turn false once it has played, its apply(null) too`]);
        expect(run.result).toBeNull();
      } finally {
        rules.steps = kept;
      }
    });
  }

  it("the promotion opt-outs are only bosses on the roster, each with its sheet's reason", () => {
    for (const [id, why] of Object.entries(PROMOTION_OPT_OUT)) {
      expect(BOSS_ROSTER.some((d) => d.id === id), id).toBe(true);
      expect(why.length, id).toBeGreaterThan(10);
    }
  });
});

describe("a draw on his move: the turn's moments don't play again (review of #787, finding 4)", () => {
  // (The moment came as your move landed and played while he thought; his move then draws: no new turn begins, so the turn's
  // events are spent. Before the fix they stayed in the view: the last show ran their length again and played them again.)
  const cases = [
    { boss: "moo", test: "fullmoon", kind: "fullMoon", crowdMoves: 2, fen: "8/8/8/8/8/3q4/5k2/7K b - - 1 60", move: "d3g3", end: "stalemate" },
    { boss: "folio", test: "revision", kind: "revision", crowdMoves: 5, fen: "8/8/8/8/4Nk2/8/8/K7 b - - 0 60", move: "f4e4", end: "insufficient_material" },
  ] as const;
  for (const c of cases) {
    it(`${c.boss}: ${c.kind} while he thinks, then his move ends it by ${c.end}`, async () => {
      const r = new MatchRunner({ settings: kitSettings({ boss: c.boss, test: c.test, maxMoves: 40 }), rng: mulberry32(3), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
      while (r.boss!.crowdMoves < c.crowdMoves) {
        if (r.bossToMove()) await r.playBoss();
        else {
          r.deal();
          const fen = r.boards.get(0)!.fen;
          await r.score(new Map([["h0", { move: [...(r.crowdAllowed() ?? legalMoves(fen))].sort()[0]!, thinkMs: 1000 }]]));
        }
      }
      expect(r.bossToMove()).toBe(true);
      expect(r.bossView()!.powers!.events.map((e) => e.kind)).toContain(c.kind);
      // (His move from a position of our own: a base on the board at its ply, as the carrots' tests do.)
      const board = r.boards.get(0)!;
      r.boards.set(0, { ...board, fen: c.fen, bases: [...(board.bases ?? []), { ply: board.history.length, fen: c.fen }] });
      r.applyBossMove(c.move);
      expect(boardEnd(r.boards.get(0)!)).toBe(c.end);
      const view = r.bossView()!;
      expect(view.powers!.events).toEqual([]);
      expect(bossTurnShowMs(view)).toBe(bossShowMs(view.lastMove));
      expect(r.finishBossBattle()).toBe("draw");
    });
  }
});

describe("the boss kit: its checks catch the past bugs' own positions", () => {
  it("#275's S2: an en passant square Stockfish drops (a piece on the square behind it): chess.js has a move Stockfish doesn't", async () => {
    // (The review's case: his d7-d5 past your c5 pawn, en passant on d6; his prize, a pawn, put on d7 behind it.)
    const before = "r1bqk1nr/pp2p1bp/n4pp1/2Pp4/7P/B4P2/P1PPP1P1/RNQ1KBNR w KQkq d6 0 7";
    expect(positionProblems(before, await sf.moves(before))).toEqual([]);
    const kept = "r1bqk1nr/pp1pp1bp/n4pp1/2Pp4/7P/B4P2/P1PPP1P1/RNQ1KBNR w KQkq d6 0 7";
    expect(epKept(kept)).toBe(false);
    const problems = positionProblems(kept, await sf.moves(kept));
    expect(problems.join("; ")).toMatch(/en passant square Stockfish drops \(d6\)/);
    expect(problems.join("; ")).toMatch(/only chess\.js: c5d6/);
    // (Cleared, as the fix does: nothing wrong.)
    const cleared = kept.replace(" d6 ", " - ");
    expect(positionProblems(cleared, await sf.moves(cleared))).toEqual([]);
  });

  it("audit 1's finding 1: every position the one en passant rule makes is one Stockfish lists the same moves for", async () => {
    // (keptEnPassant's own cases: rules.test.ts; and the audit's balloon, every shape on every empty square of the audit's position.)
    const cases = [
      "4k3/8/8/4Pp2/8/8/8/4K3 w - f6 0 2",
      "4k3/5n2/8/4Pp2/8/8/8/4K3 w - f6 0 2",
      "4k3/8/5n2/4Pp2/8/8/8/4K3 w - f6 0 2",
      "4k3/8/8/5p2/8/8/8/4K3 w - f6 0 2",
      "4k3/8/8/K3Pp1r/8/8/8/8 w - f6 0 2",
      "4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 1",
      "4k3/8/8/8/3Pp3/8/3N4/4K3 b - d3 0 1",
    ].map(keptEnPassant);
    const audit = "2rq1b2/pP1kp3/2p5/4Pp1P/1P3Q2/3b1P1N/2b4P/R1B1KBrR w KQ f6 0 25";
    for (const shape of ["p", "n", "b", "r", "q"] as const)
      for (const f of "abcdefgh") for (let r = 1; r <= 8; r++) cases.push(landCheck(audit, shape, `${f}${r}`, []) ?? "");
    let checked = 0;
    for (const fen of cases.filter(Boolean)) {
      expect(positionProblems(fen, await sf.moves(fen)), fen).toEqual([]);
      checked++;
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("#273: a hop onto your second rank hands him a queen before you move (1.e3 e5 2.a3 e4 3.a4, then e4 over e3 to e2)", () => {
    const crowdLeft = sanLineToUci(["e3", "e5", "a3", "e4", "a4"]).reduce((f, m) => applyMove(f, m), START_FEN);
    const hopped = crowdLeft.replace("P3p3/4P3/1PPP1PPP", "P7/4P3/1PPPpPPP");
    expect(hopped).not.toBe(crowdLeft);
    expect(newPromotions(crowdLeft, hopped).sort()).toEqual(["e2d1", "e2f1"]);
    expect(newPromotions(crowdLeft, crowdLeft)).toEqual([]);
  });
});

/**
 * Bosses whose powers so far put no event in the queue: Santa (Dec 18), whose naughty and nice is a standing rule on two pawns
 * (santa-hats.test.ts plays whole battles against it) and whose ultimate, the Sleigh Ride, is still to come (`noUlt` until then). His id
 * leaves this list with the Sleigh Ride.
 */
const QUIET: readonly string[] = ["santa"];

describe("the boss kit: every boss, every step", () => {
  for (const def of kitBosses()) {
    it(`${def.id}: his passive and his ultimate forced on early, the invariants after every step`, async () => {
      const failures: string[] = [];
      const kinds = new Set<string>();
      let steps = 0;
      for (const battle of kitBattles(def, MAX_MOVES, EXTRA)) {
        const run = await runBattle(battle, sf);
        failures.push(...run.failures);
        // (A switch whose power waits on the crowd's first move: its battle shows it.)
        const first = KIT_FIRST_MOVE[battle.test];
        if (first) expect(run.events.has(first.kind), `${def.id}, ?power=${battle.test}: no ${first.kind}`).toBe(true);
        steps += run.steps;
        for (const e of run.events) kinds.add(e);
        for (const p of Object.keys(run.played)) kinds.add(`step:${p}`);
      }
      expect(failures.slice(0, 5).join("\n\n")).toBe("");
      // (Enough of the battle to mean something, and his powers seen at work.)
      expect(steps).toBeGreaterThan(30);
      expect(kinds.has("step:boss") && kinds.has("step:crowd")).toBe(true);
      // (A boss whose powers so far are a standing rule alone has no event to show, QUIET: his rule's own tests see it at work.)
      if (!QUIET.includes(def.id)) expect([...kinds].filter((k) => !k.startsWith("step:") && k !== "warn").length, `no power event in ${def.id}'s battles`).toBeGreaterThan(0);
    }, 60_000 * (1 + EXTRA));
  }
});

describe("the one sum for his turn's hold (bossTurnHoldMs), every boss's battle (review of #1077, should-fix 1)", () => {
  // (The eleven terms as the server and solo wrote them by hand before phase 0, and Smudgy's rook taken since (Dec 15), each read from the
  // input it read then: the server's from his view or his state, solo's all from the view. Each is also asked with the other input bare,
  // so a boss's hook that reads the wrong one fails here even where his view and his state agree.)
  type View = Parameters<typeof bossTurnHoldMs>[0];
  type State = BossState;
  const serverSum = (view: View, b: State) =>
    landedEarlyMs(b) + fullMoonMs(view) + gingerTurnMs(view) + folioTurnMs(b) + popOffMs(b) + zebraTurnMs(b) + chandyTurnMs(b) + bigboyTurnMs(b) + sawyerTurnMs(view) + birdieTurnMs(view) + strangerTurnMs(view) + smudgyTurnMs(view);
  const soloSum = (v: View) =>
    landedEarlyMs(v) + fullMoonMs(v) + gingerTurnMs(v) + folioTurnMs(v) + popOffMs(v) + zebraTurnMs(v) + chandyTurnMs(v) + bigboyTurnMs(v) + sawyerTurnMs(v) + birdieTurnMs(v) + strangerTurnMs(v) + smudgyTurnMs(v);
  /** Every way to ask: the server's two inputs, each against a bare one, and solo's view alone (problems, in words). */
  const mismatches = (view: View, b: State, where: string): string[] => {
    // (Bare: his id, his move count and an empty board, nothing more.)
    const bare = { id: b.id, crowdMoves: b.crowdMoves, crowdSide: view.crowdSide, board: { fen: START_FEN, history: [] } } as unknown as View & State;
    const out: string[] = [];
    for (const [name, v, s] of [["server", view, b], ["view, bare state", view, bare], ["bare view, state", bare, b]] as const)
      if (bossTurnHoldMs(v, s) !== serverSum(v, s)) out.push(`${where}, ${name}: ${bossTurnHoldMs(v, s)}, by hand ${serverSum(v, s)}`);
    if (bossTurnHoldMs(view) !== soloSum(view)) out.push(`${where}, solo: ${bossTurnHoldMs(view)}, by hand ${soloSum(view)}`);
    return out;
  };

  for (const def of kitBosses()) {
    it(`${def.id}: before each of his moves, the one sum equals the terms, from the server's two inputs and from solo's view`, async () => {
      const wrong: string[] = [];
      let checked = 0;
      for (const battle of kitBattles(def, MAX_MOVES, EXTRA)) {
        await runBattle(battle, null, (r, _fen, who) => {
          if (who !== "boss") return;
          const b = r.state.boss!;
          wrong.push(...mismatches(r.bossView()!, b, `?power=${battle.test || "none"}, move ${b.crowdMoves}`));
          checked++;
        });
      }
      expect(wrong.slice(0, 5).join("\n")).toBe("");
      expect(checked).toBeGreaterThan(5);
    }, 60_000 * (1 + EXTRA));
  }

  it("Alfil's early landing and Big Boy's toppled tower (seen in no short battle) are read from his state, as the server did", () => {
    const b = { id: "alfil", crowdMoves: 3, crowdSide: "w", board: { fen: START_FEN, history: [] }, powers: { landed: { early: true, at: 3 }, events: [{ kind: "topple", by: "crowd" }] } } as unknown as State;
    expect(landedEarlyMs(b)).toBeGreaterThan(0);
    expect(bigboyTurnMs(b)).toBeGreaterThan(0);
    expect(mismatches(b as unknown as View, b, "crafted")).toEqual([]);
    expect(bossTurnHoldMs({ id: "alfil", crowdMoves: 3, crowdSide: "w", board: { fen: START_FEN, history: [] } } as unknown as View, b)).toBe(landedEarlyMs(b) + bigboyTurnMs(b));
  });
});
