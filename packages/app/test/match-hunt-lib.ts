/**
 * The crash hunt's second half (Dec 23, notes/briefs/crash-hunt.md): whole matches through the app's own solo code (SoloMatch, and the
 * two-board match over two of them) on fake timers, each made from its number `n` alone. You play at random, at random times: moves, the
 * God King's move and Strike, items, the ultimate's trigger, timed steps, turns nobody picks, and a reload from what the device kept at
 * any moment, a power's or your move's scoring included. Every 100 ms the open screen's board and eval bar position are worked out.
 */
import { vi } from "vitest";
import { BATTLE_TOWER, BOSS_ROSTER, DEFAULT_SETTINGS, KING_ITEMS, PIECE_ITEMS, RAID_SETTINGS, START_ITEMS, minions, mulberry32, type Settings } from "@chessroyale/core";
import { applyMove, boardEnd, gameEnd, inCheck, legalMoves, pieceAt, type UciEngine } from "@chessroyale/chess";
import { fakeScore, hash, kitBosses, towerBosses } from "../../chess/test/boss-kit-lib.ts";
import { crowdView, evalFenOf, joltOf, momentsOf, shownBoardOf, turnMomentsOf } from "../src/components/BossPowers.tsx";
import type { BossView, Phase } from "../src/game.ts";
import { SoloKeep, loadKeptSolo } from "../src/solo-kept.ts";
import { SoloMatch } from "../src/solo.ts";
import type { KeptGame } from "../src/tower.ts";
import { loadKeptPair } from "../src/two-boards-kept.ts";
import { TwoBoardMatch, soloBoard, type TwoBoardResult } from "../src/two-boards.ts";

const T0 = Date.UTC(2026, 11, 23, 12);
const store = new Map<string, string>();
const listeners = new Map<string, Set<() => void>>();
const doc = { visibilityState: "visible" };

export function matchGlobals(): () => void {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  vi.setSystemTime(T0);
  vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("Worker", class { onmessage = null; onerror = null; postMessage() {} terminate() {} });
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  vi.stubGlobal("document", Object.assign(doc, { addEventListener: (t: string, f: () => void) => void (listeners.get(t) ?? listeners.set(t, new Set()).get(t)!).add(f), removeEventListener: (t: string, f: () => void) => void listeners.get(t)?.delete(f) }));
  return () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  };
}

export interface MatchRun {
  n: number;
  what: string;
  result: string | null;
  moves: number;
  did: Record<string, number>;
  kinds: Record<string, number>;
  failures: string[];
  log: string[];
}

/** The stand-in engine with a taste (crash-hunt-lib.ts's), as the app's own. */
function engine(taste: number): UciEngine {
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
    topMoves: async (fen: string, n: number) => ranked(fen).slice(0, n),
    scoreMoves: async (fen: string, moves: string[]) => ranked(fen, moves),
    scoreMovesAt: async (fen: string, moves: string[]) => ranked(fen, moves),
    topMovesAt: async (fen: string, n: number, _nodes: number, only?: string[]) => ranked(fen, only ?? legalMoves(fen)).slice(0, n),
    playAtElo: async (fen: string) => ranked(fen)[0]?.move ?? "0000",
  } as unknown as UciEngine;
}

/** What the open screen works out now (Boss.tsx's moments, board and eval bar), from this match's phase. */
function screenNow(m: SoloMatch): string | null {
  const p = m.phase as Extract<Phase, { kind: "boss" }>;
  const view = (p.kind === "boss" ? p.boss : m.boss) as BossView | null;
  if (!view) return null;
  const list = p.kind !== "boss" ? momentsOf(view, 1_000_000) : p.thinking ? (p.lights || p.rush || p.dodge || p.stack ? [] : turnMomentsOf(view)) : momentsOf(view, p.until);
  const { orientation } = crowdView(view, view.crowdSide);
  const now = Date.now();
  const s = shownBoardOf(view, list, now, view.board.fen, orientation);
  for (const x of list) joltOf(view, list, x, now);
  const fen = evalFenOf(s, view.board.fen);
  try {
    gameEnd(fen, []);
  } catch (e) {
    return `the eval bar can't read ${fen}: ${(e as Error).message}`;
  }
  return null;
}

export async function matchHunt(n: number): Promise<MatchRun> {
  const g = mulberry32(Math.floor(hash(`match-hunt:${n}`) * 2 ** 32));
  const chance = (p: number) => g() < p;
  const of = <T>(xs: readonly T[]): T => xs[Math.floor(g() * xs.length)]!;
  const int = (a: number, b: number) => a + Math.floor(g() * (b - a + 1));
  store.clear();
  listeners.clear();
  doc.visibilityState = "visible";
  // (The last match's own timers with it, or they'd draw from this one's numbers.)
  vi.clearAllTimers();
  vi.setSystemTime(T0);
  const random = vi.spyOn(Math, "random").mockImplementation(mulberry32(n * 7919 + 1));

  const kind = of(["alone", "alone", "alone", "tower", "tower", "minion", "raid", "pair", "pair"] as const);
  const roster = kitBosses().filter((b) => b.id !== "recluse");
  const apart = (ids: readonly string[]) => BATTLE_TOWER.apart.some(([a, b]) => ids.includes(a) && ids.includes(b));
  let ids: string[];
  if (kind === "minion" || (kind === "pair" && chance(0.6))) ids = kind === "pair" ? [of(minions()).id, of(minions()).id] : [of(minions()).id];
  else if (kind === "pair") ids = [of(roster).id, of(roster).id];
  else if (kind === "tower") {
    const k = int(1, 3);
    do ids = Array.from({ length: k }, () => of(towerBosses()));
    while (new Set(ids).size < k || apart(ids));
  } else ids = [of(roster).id];
  const def = BOSS_ROSTER.find((d) => d.id === ids[0])!;
  const powered = !minions().some((x) => x.id === ids[0]);
  const test = !powered || chance(0.35) ? "" : of([def.powers?.passive ?? "", def.powers?.ultimate ?? ""]);
  const floor = int(1, 99);
  const things = ["dice-block", ...KING_ITEMS, ...START_ITEMS, ...Object.keys(PIECE_ITEMS)];
  const items = kind === "tower" && chance(0.75) ? Array.from({ length: int(1, 3) }, () => ({ item: of(things), holder: "you", seed: int(1, 1e6) })) : undefined;
  const base = {
    ...DEFAULT_SETTINGS,
    ...RAID_SETTINGS,
    bossFixedElo: 1600,
    bossDifficulty: 0,
    bossAloneMaia: kind === "minion" || kind === "pair" ? 900 : 0,
    bossHidden: false,
    bossUnfinished: true,
    bossMaxMoves: of([12, 30, 60]),
    lastStandFromMove: of([0, 5]),
    ...(kind === "alone" ? { bossAloneClock: chance(0.5) } : {}),
    ...(kind === "raid" ? { lobbySize: 8 } : {}),
    ...(kind === "tower" ? { towerFloor: floor, bossIds: ids, bossAvoid: "", ...(items ? { towerItems: items } : {}) } : {}),
    bossId: ids[0],
    bossPowerTest: test,
  } as Settings;
  const taste = of([0, 1, 2]);
  const engines = [engine(of([0, 1, 2]))];
  const reloads = of([0, 0, 0.002, 0.01, 0.03]);
  const idle = of([0, 0, 0.1]);
  const trigger = of([0, 0.2, 1]);
  const king = of([0, 0.1, 0.4]);
  const hides = of([0, 0, 0.005]);
  // (From match 20000 on, so the numbers before keep their matches.)
  const mashes = n >= 20_000 ? of([0.02, 0.1]) : 0;
  const what = `match ${n}: ${kind} ${ids.join(" + ")}${kind === "tower" ? ` floor ${floor}` : ""}, ?power=${test || "none"}, items ${items?.map((i) => i.item).join(", ") ?? "none"}, reload ${reloads}, trigger ${trigger}, king ${king}`;
  const run: MatchRun = { n, what, result: null, moves: 0, did: {}, kinds: {}, failures: [], log: [] };
  const did = (k: string) => (run.did[k] = (run.did[k] ?? 0) + 1);
  const say = (s: string) => void (run.log.push(`${Date.now() - T0} ${s}`), run.log.length > 400 && run.log.shift());
  const fail = (s: string) => void (run.failures.length < 5 && run.failures.push(`${what}\n  at ${Date.now() - T0} ms: ${s}\n  last: ${run.log.slice(-6).join(" | ")}`));
  const loose = (e: unknown) => fail(`an error nobody caught: ${(e as Error)?.stack?.split("\n").slice(0, 5).join(" < ") ?? String(e)}`);
  process.on("unhandledRejection", loose);

  /**
   * Every command there is, in any phase (a flash, his thinking, a cutscene, the result), as a tap on a button left live there would be:
   * the match takes it or not, and nothing of it is played later.
   */
  const mash = (s: SoloMatch) => {
    const fen = s.runner?.boards.get(s.runner.state.boards[0]!)?.fen;
    if (!fen || s.phase.kind === "play") return;
    did(`mashed in ${s.phase.kind}`);
    const act = int(0, 5);
    if (act === 0) s.callKing(chance(0.5));
    else if (act === 1) s.submit(of(legalMoves(fen)) ?? null);
    else if (act === 2) s.useItem(of(things));
    else if (act === 3) s.rollDice();
    else if (act === 4) s.darkTry(of(legalMoves(fen)) ?? "a1a2");
    else s.runner.triggerUltimate();
  };
  /** Hollow's dark plays your move on the turn it flashed, never a later one. */
  const watched = (m: SoloMatch) => {
    const ply = () => m.runner?.boards.get(m.runner.state.boards[0]!)?.history.length ?? 0;
    const pick = (m as unknown as { pickTurn: (r?: boolean) => Promise<void> }).pickTurn.bind(m);
    (m as unknown as { pickTurn: unknown }).pickTurn = async (r?: boolean) => {
      const at = ply();
      await pick(r);
      if (!(m as unknown as { stopped: boolean }).stopped && (m.phase.kind === "play" ? ply() : at) !== at) fail(`the dark's move for ply ${at} came at ply ${ply()}`);
    };
    return m;
  };

  /** One person at one board: what they do each tick. */
  const player = (m: () => SoloMatch) => {
    let acted = "";
    let at = 0;
    let vote = "";
    return () => {
      const s = m();
      if (mashes && chance(mashes)) mash(s);
      const p = s.phase as Record<string, unknown> & { kind: string };
      run.kinds[p.kind] = (run.kinds[p.kind] ?? 0) + 1;
      if (p.kind === "play") {
        const key = `${p.startsAt}:${(p.board as { ply: number }).ply}`;
        if (acted !== key) {
          acted = key;
          at = chance(idle) ? Infinity : (p.startsAt as number) + int(-400, 3000);
        }
        if (Date.now() < at || s.kingCalled) return;
        const fen = (p.board as { fen: string }).fen;
        if (chance(trigger) && s.runner.triggerUltimate()) did("trigger");
        if (items && chance(0.3)) {
          const it = of(items).item;
          if (it === "dice-block") s.rollDice();
          else s.useItem(it);
          did(`item ${it}`);
          at = Date.now() + int(0, 4000);
          return;
        }
        if (kind !== "pair" && chance(king)) {
          const strike = chance(0.5);
          s.callKing(strike);
          did(strike ? "strike" : "king's move");
          at = Date.now() + int(0, 4000);
          return;
        }
        const allowed = s.runner.crowdAllowed() ?? legalMoves(fen);
        if (!allowed.length) return fail(`your turn with no move allowed: ${fen}`);
        const ranked = taste ? [...allowed].sort((a, b) => (pieceAt(fen, b.slice(2, 4)) ? 1 : 0) - (pieceAt(fen, a.slice(2, 4)) ? 1 : 0)) : allowed;
        const move = taste && chance(0.6) ? ranked[0]! : of(allowed);
        const dark = s.runner.darkSquares();
        if (dark.length && chance(0.5)) {
          const d = of(dark);
          s.darkTry(chance(0.5) ? `${d}${d === "a1" ? "a2" : "a1"}` : move);
          did("dark try");
        } else s.submit(move);
        say(`you ${move}`);
        at = Date.now() + int(300, 2000);
      } else if (p.kind === "boss") {
        const st = s.runner.state.boss?.powers;
        if (p.lights && chance(0.3)) s.lightsTap(chance(0.6) ? of(st?.lightsOut?.rounds.flatMap((r) => r.answers) ?? ["a1"]) : `${of([..."abcdefgh"])}${int(1, 8)}`);
        if (p.rush && chance(0.3)) {
          const mv = (st?.dash?.rush?.moves ?? [])[0];
          if (mv && chance(0.5)) s.rushPlace(mv.to, mv.from);
          else s.rushPlace(`${of([..."abcdefgh"])}${int(1, 8)}`, `${of([..."abcdefgh"])}${int(1, 8)}`);
        }
        if (p.dodge) {
          const r = (p.dodge as { round: number }).round;
          const safe = st?.chandy?.dodge?.rounds[r]?.safe;
          if (vote !== `${r}` && chance(0.2)) {
            s.dodgeVote(safe && chance(0.85) ? safe : `${of([..."abcdefgh"])}${int(1, 8)}`);
            vote = `${r}`;
          }
        }
        if (p.stack && chance(0.1)) s.stackTap();
      } else if (p.kind === "reveal" && chance(0.1)) s.skipReveal();
    };
  };

  const waits = { phase: "", since: Date.now() };
  /** Nothing moves for ten minutes, and no clock of yours still runs (`ticking`: until when). */
  const stuck = (key: string, ticking = 0): boolean => {
    if (key !== waits.phase) {
      waits.phase = key;
      waits.since = Date.now();
    }
    return Date.now() - waits.since > 10 * 60_000 && !(ticking && Date.now() < ticking + 60_000);
  };
  const away = async () => {
    vi.setSystemTime(Date.now() + of([0, 500, 5_000, 60_000]));
    did("reload");
  };

  try {
    if (kind === "pair") {
      const names = ids;
      let result: TwoBoardResult | null = null;
      let results = 0;
      const bank = of([30, 120, 600]);
      const make = () => {
        const made: SoloMatch[] = [];
        const tb: TwoBoardMatch = new TwoBoardMatch(
          { opponents: names.map((bossId) => ({ bossId, maia: 900, powers: powered && chance(0.8) })), clock: { bankSeconds: bank, incrementSeconds: 10 }, keep: "k", onResult: (r) => (results++, (result = r)) },
          (opp, i, kept) => {
            const m = new SoloMatch(engines, "Ann", { ...base, bossId: opp.bossId, bossPowerTest: i === 0 && opp.powers ? test : "", bossUnfinished: !!powered, ...(opp.powers ? {} : { bossNoUltTest: true }), bossAloneClock: false, bossClock: false, timeBankSeconds: 24 * 3600, timeIncrementSeconds: 0, moveClockSeconds: 24 * 3600, moveClockSteps: [], ...kept?.settings }, false, false);
            made[i] = watched(m);
            return soloBoard(m);
          },
        );
        return { tb, made };
      };
      let pair = make();
      pair.tb.start();
      const hands = [0, 1].map((i) => player(() => pair.made[i]!));
      for (let i = 0; i < 40_000 && !pair.tb.over; i++) {
        if ((run.did.reload ?? 0) < 12 && chance(reloads) && !pair.tb.result) {
          const kept = loadKeptPair("k");
          const before = kept?.boards.map((b) => b.game.snapshot) ?? null;
          say(`reload ${kept ? "" : "(nothing kept)"} phases ${pair.made.map((m) => m.phase.kind)}`);
          const text = store.get("brc.pairKept");
          pair.tb.dispose();
          if (text) store.set("brc.pairKept", text);
          await away();
          pair = make();
          pair.tb.start();
          await vi.advanceTimersByTimeAsync(0);
          if (before && !loadKeptPair("k")) fail("the kept match was dropped by its own reload");
        }
        hands[int(0, 1)]!();
        if (chance(king * 0.02)) {
          pair.tb.callKing(chance(0.5));
          if (chance(0.8)) pair.tb.pickBoard(int(0, 1));
          else pair.tb.cancelPick();
          did("king's pick");
        }
        if (chance(0.0002)) {
          pair.tb.leave();
          did("left");
          // (Before the first move the app closes the screen: no result.)
          if (!pair.tb.result) {
            if (loadKeptPair("k")) fail("left before the first move, and still kept");
            break;
          }
        }
        for (const m of pair.made) {
          const s = screenNow(m);
          if (s) fail(s);
        }
        const pools = pair.made.map((m) => m.runner?.state.boss?.kingCharges ?? null);
        if (!pair.tb.result && pools[0] !== null && pools[1] !== null && pools[0] !== pools[1]) fail(`the God King's charges differ between the boards: ${pools}`);
        if (pair.tb.bankLeft() < 0) fail(`your clock is under zero: ${pair.tb.bankLeft()}`);
        if (stuck(JSON.stringify([pair.tb.result, pair.made.map((m) => [m.phase.kind, m.moves.length])]), pair.tb.clockRun() && pair.tb.bankLeft() > 0 ? Infinity : 0)) {
          fail(`nothing moves for ten minutes: ${pair.made.map((m) => m.phase.kind)}, clock ${pair.tb.bankLeft()}`);
          break;
        }
        await vi.advanceTimersByTimeAsync(100);
      }
      const r = pair.tb.result as TwoBoardResult | null;
      if (!r && run.did.left) run.result = "left before it began";
      else if (!r || !pair.tb.over) fail("the match never ends");
      else {
        run.result = r.end;
        await vi.advanceTimersByTimeAsync(60_000);
        if (results !== 1) fail(`its result was sent ${results} times`);
        if (JSON.stringify(result) !== JSON.stringify(r)) fail("the result sent isn't the match's");
        if (r.won !== r.boards.every((b) => b === "crowd" || (b as unknown) === "won")) fail(`won ${r.won} with boards ${JSON.stringify(r.boards)}`);
        if (loadKeptPair("k")) fail("the match is over and still kept");
      }
      run.moves = pair.made.reduce((a, m) => a + m.moves.length, 0);
      pair.tb.dispose();
    } else {
      let last: KeptGame | null = null;
      let done = 0;
      const make = () => {
        const m = new SoloMatch(engines, "Ann", base, false, kind === "raid");
        if (kind === "tower") m.tower = { keep: (k: KeptGame) => void (last = JSON.parse(JSON.stringify(k))), done: () => void done++, askBall: async () => chance(0.8) } as never;
        else {
          m.kept = new SoloKeep({ at: T0, bots: kind === "raid", settings: () => m.settings, facts: () => ({ mode: "boss" as const, players: 1, team: null, bossId: ids[0]!, bossElo: 1600 }), boss: () => m.runner?.boss?.id ?? null });
          m.kept.ready("u", "0123456789abcdef01", "battle1");
        }
        watched(m);
        m.subscribe(() => {
          const p = m.phase as { kind: string; thinking?: boolean };
          say(`${p.kind}${p.thinking ? " thinking" : ""}`);
        });
        return m;
      };
      let m = make();
      m.start();
      const hand = player(() => m);
      for (let i = 0; i < 90_000 && m.phase.kind !== "results"; i++) {
        if ((run.did.reload ?? 0) < 12 && chance(reloads) && !m.decided) {
          const kept = kind === "tower" ? last : (loadKeptSolo()?.kept ?? null);
          if (kept) {
            const crowd = m.runner.boss!.crowdMoves;
            say(`reload in ${m.phase.kind}`);
            const text = new Map(store);
            m.dispose();
            for (const [k, v] of text) store.set(k, v);
            await away();
            m = make();
            await Promise.race([m.resume(JSON.parse(JSON.stringify(kept))).catch((e) => fail(`the kept game can't be resumed: ${(e as Error).stack?.split("\n").slice(0, 5).join(" < ")}`)), vi.advanceTimersByTimeAsync(60_000)]);
            if (m.runner.boss!.crowdMoves < crowd - 1) fail(`a reload lost moves: ${crowd} to ${m.runner.boss!.crowdMoves}`);
          }
        }
        if (chance(hides)) {
          doc.visibilityState = doc.visibilityState === "visible" ? "hidden" : "visible";
          for (const f of [...(listeners.get("visibilitychange") ?? [])]) f();
          did("hidden or back");
        }
        if (chance(0.0001)) {
          const before = m.exit === "leave";
          m.resign();
          did("resigned");
          // (Before move 1: nothing to record, the app goes home.)
          if (before && (m.phase as Phase).kind !== "results") break;
        }
        hand();
        const s = screenNow(m);
        if (s) fail(s);
        const board = m.runner?.boards.get(m.runner.state.boards[0]!);
        if (stuck(`${m.phase.kind}:${board?.history.length}:${doc.visibilityState}`, m.phase.kind === "play" ? (doc.visibilityState === "hidden" ? Infinity : m.phase.deadline) : 0)) {
          fail(`nothing moves for ten minutes: ${m.phase.kind} ${JSON.stringify(m.phase).slice(0, 200)}`);
          break;
        }
        await vi.advanceTimersByTimeAsync(100);
      }
      const p = m.phase as { kind: string; bossResult?: string; left?: unknown };
      if (p.kind !== "results" && run.did.resigned) run.result = "left before it began";
      else if (p.kind !== "results") fail(`no result: ${p.kind}`);
      else {
        run.result = p.left ? "left" : (p.bossResult ?? null);
        // (Decided on the board: the result is that one, whoever's power came with it.)
        const b = m.runner.boards.get(m.runner.state.boards[0]!)!;
        const end = boardEnd(b);
        const crowd = m.runner.boss!.crowdSide;
        if (!p.left && end) say(`end ${JSON.stringify(end)}`);
        const mated = !legalMoves(b.fen).length && inCheck(b.fen) ? (b.fen.split(" ")[1] === crowd ? "boss" : "crowd") : null;
        if (!p.left && mated && kind !== "raid" && p.bossResult !== mated) fail(`${mated} mated, but the result is ${p.bossResult}: ${b.fen}`);
        if (!p.left && p.bossResult !== m.runner.boss!.result) fail(`the results say ${p.bossResult}, the match ${m.runner.boss!.result}`);
      }
      run.moves = m.moves.length;
      m.dispose();
    }
  } catch (e) {
    fail(`it threw: ${(e as Error).stack?.split("\n").slice(0, 7).join(" < ")}`);
  }
  await vi.advanceTimersByTimeAsync(120_000).catch((e) => fail(`after it was closed: ${String(e)}`));
  process.off("unhandledRejection", loose);
  random.mockRestore();
  return run;
}
