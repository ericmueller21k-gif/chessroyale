/**
 * The crash hunt's battles (Dec 23, notes/briefs/crash-hunt.md): each made from its number `n` alone, through the match runner, the boss
 * kit's checks after every step (boss-kit-lib.ts Checker) and the screens' sums over the view (their moments, the board drawn through each,
 * the position the eval bar reads). What it mixes that the kit's own battles don't: every level and tower floor, long battles into
 * endgames, a crowd of one, a party or a raid, the tower's items, Last Stand, the God King's move and Strike, a turn nobody picks, a
 * person leaving, wrong, junk and missing answers to every step, and the match rebuilt from its snapshot (a reload, the lobby's every
 * event) between any two steps.
 */
import { gameEnd, MatchRunner, KIT_TURN_STEPS, applyMove, inCheck, legalMoves, pieceAt, stepIs, type DueStep, type StepDone, type EngineLike } from "@chessroyale/chess";
import { BATTLE_TOWER, BOSS_DIFFICULTY, BOSS_ALONE_SCORING, DEFAULT_SETTINGS, KING_ITEMS, PIECE_ITEMS, RAID_SETTINGS, START_ITEMS, minions, mulberry32, towerPartySettings, type Settings } from "@chessroyale/core";
import { Checker, KIT_EXTRA_TESTS, KIT_OPENING, KIT_STRESS, fakeScore, hash, kitBosses, kitKept, towerBosses, type StockfishMoves } from "../../chess/test/boss-kit-lib.ts";
import { bossUi, evalFenOf, joltOf, mateMomentsOf, momentsOf, shownBoardOf, turnMomentsOf, crowdView } from "../src/components/BossPowers.tsx";
import { partsOf } from "../src/boss-side.ts";
import type { BossView } from "../src/game.ts";

export interface HuntRun {
  n: number;
  what: string;
  result: string | null;
  moves: number;
  steps: number;
  played: Record<string, number>;
  events: string[];
  did: Record<string, number>;
  failures: string[];
  log?: string[];
}

const apart = (ids: readonly string[]) => BATTLE_TOWER.apart.some(([a, b]) => ids.includes(a) && ids.includes(b));

/** The stand-in engine with a taste (0: the kit's hash; 1: takes what it can; 2: gives check and mates): games that thin out and end. */
function engine(taste: number): EngineLike {
  const score = (fen: string, m: string) => {
    let s = fakeScore(fen, m);
    if (taste >= 1 && pieceAt(fen, m.slice(2, 4))) s += 0.25;
    if (taste >= 2) {
      const after = applyMove(fen, m);
      if (inCheck(after)) s += legalMoves(after).length ? 0.2 : 1;
    }
    return Math.max(0.01, Math.min(0.99, s));
  };
  const ranked = (fen: string, moves: readonly string[] = legalMoves(fen)) => [...new Set(moves)].map((move) => ({ move, expected: score(fen, move) })).sort((a, b) => b.expected - a.expected || (a.move < b.move ? -1 : 1));
  return {
    topMoves: async (fen, n) => ranked(fen).slice(0, n),
    scoreMoves: async (fen, moves) => ranked(fen, moves),
    topMovesAt: async (fen, n, _nodes, only) => ranked(fen, only ?? legalMoves(fen)).slice(0, n),
    playAtElo: async (fen) => ranked(fen)[0]?.move ?? "0000",
  };
}

/** What the screens work out from the view, at a few points of every moment (tower-boss-screens.test.ts has the finer comparison). */
function screens(r: MatchRunner): string[] {
  const view = JSON.parse(JSON.stringify(r.bossView())) as BossView | null;
  if (!view) return [];
  const out: string[] = [];
  const fen = view.board.fen;
  const { orientation } = crowdView(view, view.crowdSide);
  // (The list Boss.tsx reads now: his turn's while he thinks, the crowd's turn's before it's dealt, and his mate's.)
  const over = r.stageComplete();
  const lists = over ? [momentsOf(view, 1_000_000), mateMomentsOf(view, 1_000_000)] : [r.bossToMove() ? turnMomentsOf(view) : momentsOf(view, 1_000_000)];
  for (const list of lists)
    for (const m of list)
      for (const f of [0, 0.3, 0.6, 0.95]) {
        const now = m.at + f * m.ms;
        const s = shownBoardOf(view, list, now, fen, orientation);
        try {
          gameEnd(evalFenOf(s, fen), []);
        } catch (e) {
          out.push(`the eval bar can't read its position in ${m.boss}'s ${m.kind} at ${Math.round(f * m.ms)} ms: ${(e as Error).message} (${evalFenOf(s, fen)})`);
        }
        joltOf(view, list, m, now);
      }
  for (const p of partsOf(view)) void bossUi(p);
  return out;
}

export async function hunt(n: number, sf: StockfishMoves | null, log = !!process.env.HUNT_LOG): Promise<HuntRun> {
  const g = mulberry32(Math.floor(hash(`crash-hunt:${n}`) * 2 ** 32));
  const chance = (p: number) => g() < p;
  const of = <T>(xs: readonly T[]): T => xs[Math.floor(g() * xs.length)]!;
  const int = (a: number, b: number) => a + Math.floor(g() * (b - a + 1));

  // ---- The battle ----
  const pool = towerBosses();
  const kind = of(["one", "one", "one", "one", "two", "two", "two", "three", "three", "recluse", "minion"] as const);
  let ids: string[] = [];
  if (kind === "recluse") ids = ["recluse"];
  else if (kind === "minion") ids = [of(minions()).id];
  else do ids = Array.from({ length: kind === "one" ? 1 : kind === "two" ? 2 : 3 }, () => of(pool));
  while (new Set(ids).size < ids.length || apart(ids));
  const tower = kind === "two" || kind === "three" || (kind === "one" && chance(0.4));
  const people = chance(0.65) ? 1 : int(2, 3);
  const raid = !tower && kind !== "recluse" && chance(0.2);
  const bots = raid ? int(4, 12) : 0;
  const side: "w" | "b" = chance(0.5) ? "w" : "b";
  const def = kitBosses().find((d) => d.id === ids[0]);
  const test = kind === "minion" || chance(0.4) ? "" : of([def?.powers?.passive ?? "", def?.powers?.ultimate ?? "", ...(KIT_EXTRA_TESTS[ids[0]!] ?? [])]);
  const level = of(BOSS_DIFFICULTY);
  const floor = tower ? int(1, 99) : undefined;
  const holders = people > 1 ? ["h0", "h1"] : ["you"];
  const all = ["dice-block", ...KING_ITEMS, ...START_ITEMS, ...Object.keys(PIECE_ITEMS)];
  const items = tower && chance(0.75) ? Array.from({ length: int(1, people > 1 ? 5 : 3) }, () => ({ item: of(all), holder: of(holders), seed: int(1, 1e6) })) : undefined;
  const maxMoves = of([20, 40, 80, 120]);
  const settings = {
    ...DEFAULT_SETTINGS,
    ...RAID_SETTINGS,
    ...(people + bots === 1 ? BOSS_ALONE_SCORING : {}),
    ...(tower && people > 1 ? towerPartySettings({}) : {}),
    bossNoStrikes: !raid,
    bossFixedElo: int(800, 2600),
    bossUnfinished: true,
    bossHidden: true,
    bossId: ids[0],
    ...(ids.length > 1 ? { bossIds: ids } : {}),
    bossMaxMoves: maxMoves,
    bossPowerTest: test,
    bossDifficulty: tower ? 0 : level.elo,
    bossAloneMaia: tower ? 0 : level.maia,
    lastStandFromMove: of([0, 5]),
    ...(people > 1 ? { kingAnyCall: true } : {}),
    ...(kind === "recluse" && chance(0.5) ? { recluseChild: true } : {}),
    ...(ids[0] === "hollow" && people + bots === 1 ? { hollowBulbs: true } : {}),
    ...(floor ? { towerFloor: floor } : {}),
    ...(items ? { towerItems: items, ...(chance(0.3) ? { towerUnlimitedTest: true } : {}) } : {}),
    ...(kind === "one" && !tower && chance(0.25) ? { raidOpening: true } : {}),
    ...(kind === "minion" ? { bossUnfinished: false, bossHidden: false } : {}),
  } as Settings;
  const crowdTaste = of([0, 0, 1, 2]);
  const engines = [engine(of([0, 0, 1, 2]))];
  const rng = mulberry32(n * 7919 + 1);
  const clock = { t: 0 };
  const opts = { settings, rng, engines, library: [of([KIT_OPENING, KIT_STRESS])], ...(chance(0.5) ? { clock: () => clock.t } : {}) };
  const entrants = [...Array.from({ length: people }, (_, i) => ({ id: `h${i}`, name: `H${i}`, isBot: false })), ...Array.from({ length: bots }, (_, i) => ({ id: `b${i}`, name: `B${i}`, isBot: true, skill: g() }))];
  const reload = of([0, 0, 0.1, 1]);
  const junk = of([0, 0.15, 0.5]);
  const trigger = of([0.05, 0.4, 1, 0]);
  const calls = of([0, 0.05, 0.25]);
  const silent = of([0, 0.03, 0.15]);
  const what = `hunt ${n}: ${ids.join(" + ")}${floor ? `, floor ${floor}` : ""}, crowd ${side === "w" ? "White" : "Black"} (${people} people, ${bots} bots), ?power=${test || "none"}, level ${tower ? "floor" : level.id}, items ${items?.map((i) => i.item).join(", ") ?? "none"}, reload ${reload}, junk ${junk}, trigger ${trigger}`;
  const run: HuntRun = { n, what, result: null, moves: 0, steps: 0, played: {}, events: [], did: {}, failures: [] };
  const events = new Set<string>();
  const lines: string[] = [];
  const say = (s: string) => log && lines.push(s);
  const did = (k: string) => (run.did[k] = (run.did[k] ?? 0) + 1);
  const fail = (s: string) => void (run.failures.length < 6 && run.failures.push(`${what}\n  ${s}`));
  let step = "the start";
  let r: MatchRunner | null = null;
  const fenOf = () => r!.boards.get(r!.state.boards[0]!)!.fen;
  try {
    r = new MatchRunner({ ...opts, entrants, raidSide: side });
    const c = new Checker(what, sf, settings);
    c.failures = run.failures;
    if (r.several()) c.follow(r);
    // A reload (solo), or the lobby's next event: the match rebuilt from its snapshot as JSON.
    const again = () => {
      if (!chance(reload)) return;
      did("reload");
      const kept = { force: r!.forceLastStand };
      const before = JSON.stringify(r!.snapshot());
      r = MatchRunner.restore(JSON.parse(before), opts);
      if (JSON.stringify(r.snapshot()) !== before) fail(`after ${step}: a snapshot restored isn't the snapshot`);
      r.forceLastStand = kept.force;
      if (r.several()) c.follow(r);
    };
    const look = async () => {
      say(`${step}: ${fenOf()}`);
      await c.position(r!, step);
      for (const s of screens(r!)) fail(`after ${step}: ${s}`);
      for (const b of r!.sideBosses()) for (const e of b.powers?.events ?? []) events.add(e.kind);
    };
    /** Plays a step due now: as the kit does, or with no engine, junk, or people's own inputs. */
    const play = async (due: DueStep, when: "hisTurn" | "crowdTurn") => {
      const before = c.board(r!);
      c.marked(r!, before, await playIt(due, when), `the ${due.kind} step`);
    };
    const playIt = async (due: DueStep, when: "hisTurn" | "crowdTurn"): Promise<StepDone | null> => {
      const x = g();
      if (due.step.timed) {
        if (x < 0.4) return r!.playStep(engines, when);
        r!.startStep();
        again();
        const here = r!.alive().filter((p) => !p.isBot).map((p) => p.id);
        const input = (): unknown => {
          const y = g();
          if (y < junk) return of([null, "junk", -5, NaN, 1e9, {}, [], { a1: "zz" }, ["x"], [1, 2, 3], "z9"]);
          switch (due.step.timed!.inputs) {
            case "misses":
              return int(0, 12);
            case "square":
              return `${of([..."abcdefgh"])}${int(1, 8)}`;
            case "taps":
              return Array.from({ length: int(0, 12) }, (_, i) => i * int(300, 1500));
            case "placements": {
              const own: Record<string, unknown> = {};
              for (let i = int(0, 12); i > 0; i--) own[`${of([..."abcdefgh"])}${int(1, 8)}`] = of(["p", "n", "b", "r", "q", "k", "P", "N", "K", "wp", "bk"]);
              return own;
            }
          }
        };
        const people = Object.fromEntries(here.filter(() => chance(0.9)).map((id) => [id, input()]));
        const done = r!.applyStep(chance(0.1) ? null : (people as never), due.kind, undefined, here.length === 1 && chance(0.5) ? here[0] : undefined);
        did(`timed ${due.kind}`);
        if (!done) fail(`after ${step}: the ${due.kind} step begun, its verdict isn't taken`);
        return done;
      }
      if (x < junk) {
        did("junk answer");
        // (As the lobby lands a host's answer: no engine, an old tab's, a wrong one.)
        r!.stepAsk(when);
        again();
        return r!.applyStep(of([null, "", "junk", "e2e4", "pass", fenOf(), "a1a1", "0000"]), due.kind, when);
      }
      if (x < junk + 0.25 && due.step.answer) {
        did("host's answer");
        const ask = r!.stepAsk(when);
        const answer = ask === null || ask === undefined ? null : await due.step.answer(engines, fenOf(), ask, due.kind);
        again();
        return r!.applyStep(answer, due.kind, when);
      }
      return r!.playStep(engines, when);
    };
    await look();
    let kept: { at: number; squares: string[] } | null = null;
    let streak = 0;
    for (let i = 0; i < 1500; i++) {
      if (r.isOver()) {
        run.result ??= "over";
        break;
      }
      if (r.stageComplete()) {
        // (Hollow's last bulb out, Boss alone: his win with no event of its own, the results' `blackout`.)
        if (r.bossBlackout) {
          did("blackout");
          run.result = r.finishBossBattle();
          if (run.result !== "boss") fail(`Hollow's last bulb is out, but the result is ${run.result}`);
        } else run.result = c.end(r, step);
        if (r.boss?.form === "child" && run.result === "crowd" && r.nextBossForm()) {
          did("next form");
          run.result = null;
          step = "the next form";
          await look();
          continue;
        }
        for (const s of screens(r)) fail(`at the end: ${s}`);
        break;
      }
      again();
      clock.t += int(200, 30_000);
      if (chance(trigger) && r.triggerUltimate()) did("trigger");
      if (r.bossToMove()) {
        const crowdLeft = fenOf();
        let s = 0;
        for (let due = r.nextStep("hisTurn"); due; due = r.nextStep("hisTurn")) {
          if (++s > KIT_TURN_STEPS) {
            fail(`after ${step}: the ${due.kind} step never clears\n  FEN ${fenOf()}`);
            return finish();
          }
          run.played[due.kind] = (run.played[due.kind] ?? 0) + 1;
          await play(due, "hisTurn");
          step = `his ${due.kind} step (move ${r.boss!.crowdMoves})`;
          await look();
          c.promotion(r, crowdLeft, step);
          if (!r.bossToMove() && !r.stageComplete() && !stepIs(due.step.wholeTurn, due.kind)) fail(`${step} ended his turn, but its sheet's wholeTurn leaves it out`);
          again();
        }
        if (r.bossToMove() && !r.stageComplete()) {
          const fen = fenOf();
          const allowed = r.bossAllowed();
          const held: string[] = kept && (kept as { at: number }).at === r.boss!.crowdMoves ? (kept as { squares: string[] }).squares : [];
          let move: string;
          if (chance(junk)) {
            did("junk move");
            // (A host that's out of date: a move he may not play, junk, his extras left out.)
            const log = console.error;
            console.error = () => {};
            try {
              move = r.applyBossMove(of(["junk", "", "e1e8", legalMoves(fen)[0]!, of(legalMoves(fen)), of(allowed ?? legalMoves(fen))]), undefined, chance(0.5) ? {} : { drag: null, showdown: null, balloon: of(["e4", "z9", "a1"]), hoops: of(["", "junk", "e4"]), crease: null, storm: of(["", "junk"]) });
            } finally {
              console.error = log;
            }
          } else {
            move = await r.playBoss(engines[0]);
            c.heldSafe(r, fen, held, allowed, `his move ${move}`);
          }
          run.played.boss = (run.played.boss ?? 0) + 1;
          step = `his move ${move} (move ${r.boss!.crowdMoves})`;
          await look();
          c.bossMove(r, fen, allowed, move, step);
        }
        streak = 0;
        continue;
      }
      const due = r.nextStep();
      if (due) {
        if (++streak > KIT_TURN_STEPS) {
          fail(`after ${step}: the ${due.kind} step never clears at the crowd's turn\n  FEN ${fenOf()}`);
          break;
        }
        run.played[due.kind] = (run.played[due.kind] ?? 0) + 1;
        const fen = fenOf();
        const before = r.boss!.crowdMoves;
        const now = due.step.crowdMove ? kitKept(r, fen, r.crowdAllowed() ?? legalMoves(fen)) : null;
        await play(due, "crowdTurn");
        if (now) kept = r.boss!.crowdMoves === before + 1 ? { at: r.boss!.crowdMoves, squares: now } : null;
        step = `the ${due.kind} step (move ${r.boss!.crowdMoves})`;
        await look();
        continue;
      }
      // The crowd's turn, dealt.
      // (A raid whose people are all struck down: its bots play on, in no battle a screen shows.)
      if (!r.alive().some((p) => !p.isBot)) {
        run.result = "struck";
        break;
      }
      r.deal();
      const fen = fenOf();
      if (items && chance(0.35)) {
        const it = of(items);
        if (it.item === "dice-block") {
          if (!r.diceRefusal(it.holder, true) && r.rollDice(it.holder)) {
            did("dice");
            step = `the dice rolled (move ${r.boss!.crowdMoves})`;
            streak = 0;
            continue;
          }
        } else if (!r.useRefusal(it.holder, it.item, true, "h0") && r.useTowerItem(it.holder, it.item, "h0")) {
          did(it.item);
          step = `${it.item} used (move ${r.boss!.crowdMoves})`;
          await look();
          if (it.item !== "extra-strike" && it.item !== "crystal-ball") {
            streak = 0;
            continue;
          }
        }
      }
      const here = r.alive().filter((p) => !p.isBot);
      if (here.length > 1 && chance(0.01)) {
        did("left");
        r.retire(of(here).id);
        step = "a person left";
        continue;
      }
      if (chance(calls) && r.callStrike(here[0]?.id ?? "h0").struck) did("strike");
      if (chance(0.03)) r.forceLastStand = true;
      const allowed = r.crowdAllowed() ?? legalMoves(fen);
      const train = r.trainJob();
      const kingOut = train && pieceAt(fen, train)?.type === "k" ? allowed.filter((m) => m.startsWith(train)) : [];
      const pick = (): string => {
        const from = kingOut.length && chance(0.9) ? kingOut : allowed;
        const caps = from.filter((m) => pieceAt(fen, m.slice(2, 4)));
        const pawns = from.filter((m) => pieceAt(fen, m.slice(0, 2))?.type === "p");
        const promo = from.filter((m) => m.length === 5);
        if (crowdTaste === 2 || chance(0.05)) {
          const mates = from.filter((m) => !legalMoves(applyMove(fen, m)).length);
          if (mates.length) return of(mates);
          const checks = from.filter((m) => inCheck(applyMove(fen, m)));
          if (checks.length && chance(0.4)) return of(checks);
        }
        if (promo.length && chance(0.7)) return of(promo);
        if (caps.length && chance(crowdTaste ? 0.7 : 0.25)) return of(caps);
        if (pawns.length && chance(0.4)) return of(pawns);
        return of(from);
      };
      // (Hollow's dark: a wrong try of the crowd's, and its own move for them.)
      const dark = r.darkSquares();
      if (dark.length && chance(0.5)) {
        did("dark try");
        r.darkTry(here[0]!.id, `${of(dark)}${of(dark)}`);
        if (r.stageComplete()) continue;
        again();
        // (A restore drops the calls and picks of the turn, never its deal.)
      }
      const picks = new Map<string, { move: string | null; thinkMs: number }>();
      const forced = r.nextStep("crowdPick") ? ((await r.playStep(engines, "crowdPick"))?.result as string) : null;
      if (forced && !(r.crowdAllowed() ?? legalMoves(fen)).includes(forced)) fail(`after ${step}: the dark plays ${forced}, which isn't allowed\n  FEN ${fen}`);
      const kings = chance(calls);
      const quiet = chance(silent);
      for (const p of here) {
        if (kings) r.kingCallers.add(p.id);
        picks.set(p.id, { move: kings || quiet ? null : (forced ?? (chance(0.02) ? of(legalMoves(fen)) : pick())), thinkMs: int(100, 9000) });
      }
      const keptNow = kitKept(r, fen, allowed);
      const before = r.boss!.crowdMoves;
      const report = await r.score(picks);
      kept = r.boss!.crowdMoves === before + 1 ? { at: r.boss!.crowdMoves, squares: keptNow } : null;
      const b0 = report.boards[0]!;
      if (b0.king) did("king's move");
      if (b0.lastStand) did("last stand");
      if (b0.flag) did("flag");
      if (quiet) did("nobody picked");
      step = `the crowd's move ${b0.result.playedMove}${b0.lastStand ? ", taken back" : ""}${b0.king ? ", the God King's" : ""} (move ${r.boss!.crowdMoves})`;
      run.played.crowd = (run.played.crowd ?? 0) + 1;
      streak = 0;
      c.round(r, report, allowed, step);
      await look();
      if (r.bossKillDue()) r.bossKill();
      if (i === 1499) fail("the battle never ends");
    }
    if (run.result === null && !run.failures.length) fail(`the battle never ended (after ${step})\n  FEN ${fenOf()}`);
  } catch (e) {
    fail(`after ${step}: throws ${(e as Error).stack?.split("\n").slice(0, 9).join("\n    ")}\n  FEN ${r ? fenOf() : "-"}`);
  }
  return finish();

  function finish(): HuntRun {
    run.moves = r?.boss?.crowdMoves ?? 0;
    run.steps = Object.values(run.played).reduce((a, b) => a + b, 0);
    run.events = [...events].sort();
    if (log) run.log = lines;
    return run;
  }
}
