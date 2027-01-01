import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FAIRPLAY, RANKED_1V1, WEEKLY_CUP, mulberry32 } from "@chessroyale/core";
import { duelAnchorLevel, duelClocks } from "@chessroyale/anticheat";
import { START_FEN, applyMove, legalMoves, type JudgeReport } from "@chessroyale/chess";
import { duelJudgePlies, duelJudgeVersion, duelPositions } from "@chessroyale/chess/duel";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { caseDetail, caseLine, casePage, fairPlayDigest, handleAdmin, longPooled, poolPlayers } from "../src/admin.ts";
import { LINKED, RELEASE_WATCH, caseOf, decide, eligibleForRanked, raiseCase, reportPlayer, roomOnly, setCase, relevel } from "../src/fairplay.ts";
import { DEEP_SCAN, noticedHold, acceptJudging, checkDuelGames, duelDigestLine, duelEvidence, eventDeepCheck, duelFlagList, duelRelevel, duelRun, duelVerdict, endStaleWaits, judgeAsks, judgeRequest, residentDeep, residentHuman, residentJudging, residentsDeepList, residentsHumanList, residentsJudgeList, cupReading } from "../src/fairplay-duel.ts";
import { fileNow } from "../src/fairplay-file.ts";
import { retireResidents } from "../src/residents.ts";
import { lockPool } from "../src/fairplay-pool.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { purgeDuelGames, recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { humanPass } from "../../../scripts/residents/human.ts";
import { inOrder, oneAfterTheOther } from "./at-once-lib.ts";
import { deletedMeanwhile } from "./gone-lib.ts";
import { memoryDb } from "./memory-db.ts";

// (Each test plays and checks whole games on a real database, up to 36 of them: 5 s and more on a busy runner, Jan 1.)
vi.setConfig({ testTimeout: 60_000 });

// (These tests play dozens of games between the same two accounts within minutes, to test fair play's reading of them. The same pair's
// daily limit (RANKED_1V1.pair, Dec 3) would leave most of them unranked, which isn't what they test: lifted for this file, then put back.)
const pairLimit = RANKED_1V1.pair as { gamesPerDay: number; pointsPerDay: number };
const pairWas = { ...pairLimit };
beforeAll(() => Object.assign(pairLimit, { gamesPerDay: Infinity, pointsPerDay: Infinity }));
afterAll(() => Object.assign(pairLimit, pairWas));

/**
 * Ranked 1 v 1's automatic checks (fairplay-duel.ts; Eric, Dec 1; simplified the same day): both players' devices score a finished game,
 * each player's moves taken from the other's device and checked against their own's on the same build; our residents' program scores any
 * ply they didn't agree on, and its numbers show which device lied; the deep check reads suspicious and reported sides on our residents'
 * host; a player whose games read as an engine's goes to review, never a ban.
 */

const T0 = 1_800_000_000_000;
const MIN = 60_000;

/** FAIRPLAY.enforcement for one test (`using`): a 1 v 1 review level pools where it's "pool" (HunChess AntiCheat), reviews where it's "review". */
function enforcement(mode: "review" | "pool") {
  const saved = FAIRPLAY.enforcement;
  (FAIRPLAY as { enforcement: string }).enforcement = mode;
  return { [Symbol.dispose]: () => void ((FAIRPLAY as { enforcement: string }).enforcement = saved) };
}

/** A long legal game (no early end), the same for a seed: a move picked from the legal ones by a simple generator. */
function line(seed: number, plies = 60): string[] {
  let x = seed;
  const moves: string[] = [];
  let fen = START_FEN;
  for (let i = 0; i < plies; i++) {
    const legal = legalMoves(fen);
    if (!legal.length) break;
    x = (x * 1103515245 + 12345) % 2147483648;
    const m = legal[x % legal.length]!;
    moves.push(m);
    fen = applyMove(fen, m);
  }
  return moves;
}

/**
 * A device's report for one ply, as the judge's job makes one: the top 8 moves (each legal move's score from `score`), then the pick if
 * outside them. `score(move, played)`: the mover's expected score.
 */
function report(fen: string, played: string, score: (m: string, played: boolean) => number): JudgeReport {
  const all = legalMoves(fen).map((m) => ({ move: m, expected: score(m, m === played) }));
  const top = [...all].sort((a, b) => b.expected - a.expected).slice(0, 8);
  return { top, extra: top.some((t) => t.move === played) ? [] : [all.find((a) => a.move === played)!] };
}
const hash = (m: string) => [...m].reduce((a, ch) => a + ch.charCodeAt(0), 0);
/** An engine user's numbers: the played move the best by 5+ points (not an only move), the rest spread below. */
const engine = (m: string, played: boolean) => (played ? 0.56 : 0.5 - (hash(m) % 30) / 100);
/** An honest player's: the played move 6 points behind the best in every other position of theirs. */
const human = (ply: number) => (m: string, played: boolean) => (played ? (Math.floor(ply / 2) % 2 === 0 ? 0.5 : 0.56) : 0.56 - (hash(m) % 30) / 100);

/** The build a device's numbers come from (chess duelJudgeVersion): two devices are compared only on the same one. */
const BUILD = { app: "test", engine: duelJudgeVersion() };
const OLD = { app: "old", engine: "an older build" };

/** Both devices' reports for a game: `w` scores White's moves this way, `b` Black's. */
function reports(moves: string[], who: { w: (ply: number) => (m: string, p: boolean) => number; b: (ply: number) => (m: string, p: boolean) => number }) {
  const fens = duelPositions(moves);
  return Object.fromEntries(duelJudgePlies(moves).map((p) => [String(p), report(fens[p]!, moves[p]!, (p % 2 === 0 ? who.w : who.b)(p))]));
}

/** Maia's chances as our residents' program would price a side: [near the engine's best, good] (a person almost never finds it, or plays it plainly). */
const RARE = [0.03, 0.12] as const;
const PLAIN = [0.5, 0.3] as const;

/** Our residents' program pricing every side waiting (the human-move check), each side's moves at the chances given for it. */
async function price(sql: Awaited<ReturnType<typeof setup>>["sql"], at: { w: readonly [number, number]; b: readonly [number, number] }, now: number) {
  for (let i = 0; i < 50; i++) {
    const { sides } = await residentsHumanList(sql, 20);
    if (!sides.length) return;
    for (const s of sides) await residentHuman(sql, { game: s.game, side: s.side, level: s.level, prices: Object.fromEntries(s.plies.map((p) => [p.ply, [at[s.side][0], at[s.side][1], at[s.side][0]]])) }, now);
  }
}

async function setup() {
  const m = memoryDb();
  const { sql, d1 } = m;
  await ensureSchema(sql);
  const ann = (await createGuest(sql, T0, "Ann")).user;
  const bob = (await createGuest(sql, T0, "Bob")).user;
  let n = 0;
  const play = async (moves: string[], endedAt: number, players = { w: ann.id, b: bob.id }, result: FinishedDuel["result"] = "1-0") => {
    // (Its code, the id's first 5 letters, as a report names it.)
    const id = `G${"ABCDEFGHJKLMNPQRSTUVWXYZ"[n++ % 24]}AAA-${endedAt}`;
    await recordDuel(sql, { id, players, control: "blitz", result, reason: "resign", moves, times: moves.map(() => 3000), startedAt: endedAt - 5 * MIN, endedAt } satisfies FinishedDuel);
    return id;
  };
  return { m, sql, d1, ann, bob, play };
}
const row = (sql: Awaited<ReturnType<typeof setup>>["sql"], id: string) =>
  sql.first<{ checked: string | null; judged: string | null; fair_at: number | null; server_wait: number; human_wait: number; pre: string | null }>("SELECT checked, judged, fair_at, server_wait, human_wait, pre FROM ranked_1v1_games WHERE id = ?", id);

type Sql = Awaited<ReturnType<typeof setup>>["sql"];
type Who = { w: (ply: number) => (m: string, p: boolean) => number; b: (ply: number) => (m: string, p: boolean) => number };
const side = async (sql: Sql, id: string, c: "w" | "b") => JSON.parse((await row(sql, id))!.checked ?? "{}")[c] ?? {};
const post = (sql: Sql, user: { id: string }, id: string, r: Record<string, JudgeReport>, at: number, version: { app: string; engine: string } | undefined = BUILD) => acceptJudging(sql, user, { game: id, reports: r, ...(version ? { version } : {}) }, at);
/** Our residents' program: every game its list names, scored as `who` says, for the plies listed. */
async function program(sql: Sql, games: Record<string, string[]>, who: Who, at: number) {
  for (let i = 0; i < 20; i++) {
    const { games: list } = await residentsJudgeList(sql, 20, at);
    if (!list.length) return;
    for (const g of list) {
      const all = reports(games[g.game] ?? g.moves, who);
      await residentJudging(sql, { game: g.game, reports: Object.fromEntries(g.plies.map((p) => [String(p), all[String(p)]!])), version: { engine: duelJudgeVersion() } }, at);
    }
  }
}
/** The deep check: every side its list names (or only `only`'s), each ply's group scored by `score`, priced at `at` chances. */
async function deep(sql: Sql, score: (ply: number) => (m: string, p: boolean) => number, chances: readonly [number, number], at: number, only?: "w" | "b") {
  for (let i = 0; i < 20; i++) {
    const { sides } = (await residentsDeepList(sql, 20, at)) as { sides: { game: string; side: "w" | "b"; moves: string[]; level: number; top?: number; plies: { ply: number; best: string | null }[] }[] };
    const mine = only ? sides.filter((x) => x.side === only) : sides;
    if (!mine.length) return;
    for (const s of mine) {
      const fens = duelPositions(s.moves);
      const scores = Object.fromEntries(
        s.plies.map((p) => {
          const played = s.moves[p.ply]!;
          const group = [...new Set([played, ...(p.best ? [p.best] : []), ...legalMoves(fens[p.ply]!)])].slice(0, FAIRPLAY.duel.deep.group);
          return [String(p.ply), group.map((m) => [m, score(p.ply)(m, m === played)])];
        }),
      );
      const prices = Object.fromEntries(s.plies.map((p) => [String(p.ply), [chances[0], chances[1], chances[0]]]));
      await residentDeep(sql, { game: s.game, side: s.side, level: s.level, scores, prices, ...(s.top !== undefined ? { topPrices: prices } : {}) }, at);
    }
  }
}
/** Both devices agree on a game on one build: Ann (White) the engine's moves, Bob a person's. */
/** Our program's numbers for what it's still asked for of one settled game's draw (the rest too, if they differ), as `who` says. */
async function scoreDraw(sql: Sql, id: string, who: Who, at: number) {
  for (let i = 0; i < 3; i++) {
    const g = (await residentsJudgeList(sql, 20, at)).games.find((x) => x.game === id);
    if (!g) return;
    const all = reports(g.moves, who);
    await residentJudging(sql, { game: id, reports: Object.fromEntries(g.plies.map((p) => [String(p), all[String(p)]!])), version: BUILD }, at);
  }
}
async function agreed(s: Awaited<ReturnType<typeof setup>>, moves: string[], at: number, who: Who = { w: () => engine, b: human }) {
  const id = await s.play(moves, at);
  const r = reports(moves, who);
  await post(s.sql, s.ann, id, r, at + MIN);
  await post(s.sql, s.bob, id, r, at + MIN);
  return id;
}
const due = T0 + (FAIRPLAY.duel.settleMinutes + 1) * MIN;

describe("both devices score a finished game, and our residents' program what they don't agree on (Dec 1, simplified)", () => {
  it("the request names every ply from the book on, both sides'; the game keeps each side's rating before it", async () => {
    const { sql, play } = await setup();
    const moves = line(1);
    const id = await play(moves, T0);
    const req = judgeRequest(id, moves)!;
    expect(req.plies[0]).toBe(FAIRPLAY.signals.bookPlies);
    expect(req.plies.length).toBe(moves.length - FAIRPLAY.signals.bookPlies);
    expect(JSON.parse((await row(sql, id))!.pre!)).toEqual({ w: { r: 1500, rd: 350, g: 0 }, b: { r: 1500, rd: 350, g: 0 } });
    expect(judgeRequest("X", moves.slice(0, 6))).toBeNull();
  });

  it("opening theory is never evidence (Dec 1): a game in a known opening is scored from the move that leaves it; theory moves an older server kept are read without them", async () => {
    const { sql, ann, bob, play } = await setup();
    // (The Najdorf's ten plies of theory, then White's king steps out of it: ply 10 is the first scored.)
    const najdorf = ["e2e4", "c7c5", "g1f3", "d7d6", "d2d4", "c5d4", "f3d4", "g8f6", "b1c3", "a7a6", "e1d2"];
    let fen = START_FEN;
    for (const m of najdorf) fen = applyMove(fen, m);
    const moves = [...najdorf];
    for (let i = 0, x = 11; i < 40; i++) {
      const legal = legalMoves(fen);
      if (!legal.length) break;
      x = (x * 1103515245 + 12345) % 2147483648;
      moves.push(legal[x % legal.length]!);
      fen = applyMove(fen, moves.at(-1)!);
    }
    const id = await play(moves, T0);
    expect(judgeRequest(id, moves)!.plies[0]).toBe(10);
    const r = reports(moves, { w: () => engine, b: human });
    expect(Object.keys(r)).not.toContain("8");
    await post(sql, ann, id, r, T0 + MIN);
    expect(await post(sql, bob, id, r, T0 + 2 * MIN)).toEqual({ ok: true, settled: true });
    expect((await caseDetail(sql, ann.id))!.duels[0]!.check!.moves[0]).toMatchObject({ ply: 10, move: "e1d2" });
    // (A side kept before theory was left out holds White's 5th move (ply 8, in theory): read without it.)
    const checks = JSON.parse((await row(sql, id))!.checked!);
    checks.w.m.unshift([8, moves[8], 0, 1, 0.5, 5, 1, 30, 0]);
    await sql.run("UPDATE ranked_1v1_games SET checked = ? WHERE id = ?", JSON.stringify(checks), id);
    expect((await caseDetail(sql, ann.id))!.duels[0]!.check!.moves[0]!.ply).toBe(10);
  });

  it("both alike on one build: settled at once, each player's moves from the other's device, agreed; our program is asked only for the plies drawn", async () => {
    const { sql, ann, bob, play } = await setup();
    const moves = line(2);
    const id = await play(moves, T0);
    const r = reports(moves, { w: () => engine, b: human });
    expect(await post(sql, ann, id, r, T0 + MIN)).toEqual({ ok: true, settled: false });
    expect(await post(sql, bob, id, r, T0 + 2 * MIN)).toEqual({ ok: true, settled: true });
    const g = (await row(sql, id))!;
    expect(g.fair_at).toBe(T0 + 2 * MIN);
    const whites = duelJudgePlies(moves).filter((p) => p % 2 === 0).length;
    expect(await side(sql, id, "w")).toMatchObject({ src: "devices", done: true, n: { agreed: whites, ours: 0, missing: 0 } });
    // (It waits for the deep check only as a new account's game, tier 2: never for its devices.)
    expect((await side(sql, id, "w")).want).toBe("a new or fast-rising account");
    expect((await side(sql, id, "w")).x).toBeUndefined();
    expect((await residentsJudgeList(sql, 20, T0 + 60 * MIN)).games).toEqual([{ game: id, moves, plies: JSON.parse(g.judged!).s }]);
    const d = (await caseDetail(sql, ann.id))!;
    expect(d.duels[0]!.check).toMatchObject({ src: "devices", done: true });
    expect(d.duels[0]!.check!.moves[0]).toMatchObject({ ply: 8, move: moves[8], best: moves[8], rank: 1, loss: 0, thinkMs: 3000 });
    // (Late answers change nothing; the answer never says what was kept: the review of #1120, N2.)
    expect(await post(sql, bob, id, r, T0 + 3 * MIN)).toEqual({ ok: true, settled: true });
  });

  describe("a few plies of a settled game are scored by our program too (docs/decisions/2027-01-01-duel-rescore.md)", () => {
    const honest: Who = { w: human, b: human };
    const SPOT = FAIRPLAY.duel.spotPlies;
    const drawnOf = async (sql: Sql, id: string) => (JSON.parse((await row(sql, id))!.judged ?? "{}") as { s?: number[] }).s;
    const ranks = (sql: Sql, id: string) => Promise.all([sql.first("SELECT white_points, black_points FROM ranked_1v1_games WHERE id = ?", id), sql.all("SELECT * FROM ranked_1v1 ORDER BY user_id")]);
    /** A game both devices agree on, settled as the second posts; `says`: our program's numbers, the engine's best for `off` plies. */
    const game = async (n: number, who = honest, version = BUILD) => {
      const s = await setup();
      const moves = line(n);
      const id = await s.play(moves, T0);
      const r = reports(moves, who);
      await post(s.sql, s.ann, id, r, T0 + MIN, version);
      expect(await post(s.sql, s.bob, id, r, T0 + MIN, version)).toEqual({ ok: true, settled: true });
      const drawn = (await drawnOf(s.sql, id))!;
      const says = (sql: Sql, plies: number[], off: number[] = [], version = duelJudgeVersion()) => {
        const ours = reports(moves, { w: (p) => (off.includes(p) ? engine : who.w(p)), b: (p) => (off.includes(p) ? engine : who.b(p)) });
        return residentJudging(sql, { game: id, reports: Object.fromEntries(plies.map((p) => [String(p), ours[String(p)]!])), version: { engine: version } }, due);
      };
      const rest = duelJudgePlies(moves).filter((p) => !drawn.includes(p));
      return { ...s, moves, id, r, drawn, rest, says, list: async () => (await residentsJudgeList(s.sql, 20, due)).games };
    };

    it("drawn as it settles, at random, duel.spotPlies a side; ours the same: counted, and nothing else moves", async () => {
      const seen = new Set<string>();
      for (let i = 0; i < 6; i++) seen.add(JSON.stringify((await game(21)).drawn));
      expect(seen.size).toBeGreaterThan(1);
      const g = await game(21);
      for (const c of [0, 1]) expect(new Set(g.drawn.filter((p) => p % 2 === c)).size).toBe(SPOT);
      expect(g.drawn.every((p) => duelJudgePlies(g.moves).includes(p))).toBe(true);
      await price(g.sql, { w: PLAIN, b: PLAIN }, due);
      const before = { w: await side(g.sql, g.id, "w"), b: await side(g.sql, g.id, "b") };
      expect(before.w.n.spot).toEqual([SPOT, 0]);
      expect(await g.list()).toEqual([{ game: g.id, moves: g.moves, plies: g.drawn }]);
      // (Half of them: the rest still listed.)
      expect(await g.says(g.sql, g.drawn.slice(0, 1))).toEqual({ ok: true, settled: false });
      expect(await g.list()).toEqual([{ game: g.id, moves: g.moves, plies: g.drawn.slice(1) }]);
      expect(await g.says(g.sql, g.drawn.slice(1))).toEqual({ ok: true, settled: true });
      for (const c of ["w", "b"] as const) expect(await side(g.sql, g.id, c)).toEqual({ ...before[c], n: { ...before[c].n, agreed: before[c].n.agreed - SPOT, ours: SPOT, spot: [SPOT, SPOT] } });
      expect(await row(g.sql, g.id)).toMatchObject({ judged: null, fair_at: T0 + MIN });
      expect(await g.list()).toEqual([]);
    });

    it("a number that differs: the whole game is scored and read on our numbers, priced again, noted, and nobody's level moves for the difference alone", async () => {
      const g = await game(22);
      await price(g.sql, { w: PLAIN, b: PLAIN }, due);
      const off = g.drawn[0]!;
      const c = off % 2 ? "b" : "w";
      const was = { w: await side(g.sql, g.id, "w"), b: await side(g.sql, g.id, "b") };
      expect(await g.says(g.sql, g.drawn, [off])).toEqual({ ok: true, settled: false });
      // (Nothing is taken in by halves.)
      expect(await side(g.sql, g.id, c)).toEqual(was[c]);
      expect(await g.list()).toEqual([{ game: g.id, moves: g.moves, plies: g.rest }]);
      expect(await g.says(g.sql, g.rest)).toEqual({ ok: true, settled: true });
      const now = { w: await side(g.sql, g.id, "w"), b: await side(g.sql, g.id, "b") };
      const other = c === "w" ? "b" : "w";
      for (const k of ["w", "b"] as const) expect(now[k].n).toMatchObject({ agreed: 0, missing: 0, spot: [SPOT, SPOT] });
      expect([now[c].x, now[other].x]).toEqual([{ own: 1, theirs: 1 }, undefined]);
      const at = (x: { m: unknown[][] }) => x.m.find((p) => p[0] === off);
      expect(at(now[c])).not.toEqual(at(was[c]));
      expect(now[c].m.filter((p: unknown[]) => p[0] !== off)).toEqual(was[c].m.filter((p: unknown[]) => p[0] !== off));
      expect(now[other].m).toEqual(was[other].m);
      // (Only the changed ply's price is asked again.)
      const asks = (await residentsHumanList(g.sql, 20)).sides;
      expect(asks.map((a) => [a.side, a.plies.map((p) => p.ply)])).toEqual([[c, [off]]]);
      for (const u of [g.ann, g.bob]) expect(await g.sql.first("SELECT status FROM fairplay_cases WHERE user_id = ? AND status != 'none'", u.id)).toBeNull();
    });

    it("a difference between two builds, ours or one the devices name: the whole game is ours, and nobody is charged", async () => {
      for (const [named, ran] of [["test", "another build"], ["a made-up build", duelJudgeVersion()]] as const) {
        const g = await game(23, honest, named === "test" ? BUILD : { app: "test", engine: named });
        await price(g.sql, { w: PLAIN, b: PLAIN }, due);
        expect(await g.says(g.sql, g.drawn, g.drawn, ran), named).toEqual({ ok: true, settled: false });
        expect(await g.list(), named).toEqual([{ game: g.id, moves: g.moves, plies: g.rest }]);
        expect(await g.says(g.sql, g.rest, [], ran), named).toEqual({ ok: true, settled: true });
        for (const c of ["w", "b"] as const) {
          expect((await side(g.sql, g.id, c)).n, named).toMatchObject({ agreed: 0, missing: 0 });
          expect((await side(g.sql, g.id, c)).x, named).toBeUndefined();
        }
      }
    });

    it("our program updated between a game's first numbers and its draw: no honest device is charged, and a charge from before is kept", async () => {
      for (const lie of [false, true]) {
        const s = await setup();
        const moves = line(33);
        const id = await s.play(moves, T0);
        const r = reports(moves, honest);
        const off = report(duelPositions(moves)[8]!, moves[8]!, engine);
        const { "8": _never, ...short } = r;
        // (Ann's app never sent ply 8, or sent a false number for it; the devices' build is the one our program runs first, or last.)
        await post(s.sql, s.ann, id, lie ? { ...r, "8": off } : short, T0 + MIN);
        await post(s.sql, s.bob, id, r, T0 + MIN);
        const [first, then] = lie ? [duelJudgeVersion(), "the next build"] : ["the build before", duelJudgeVersion()];
        const says = (plies: readonly number[], all: Record<string, JudgeReport>, build: string) => residentJudging(s.sql, { game: id, reports: Object.fromEntries(plies.map((p) => [String(p), all[String(p)]!])), version: { engine: build } }, due);
        expect(await says([8], lie ? r : { ...r, "8": off }, first)).toEqual({ ok: true, settled: true });
        const x = lie ? { own: 1, theirs: 0 } : undefined;
        expect((await side(s.sql, id, "w")).x).toEqual(x);
        expect(await says((await drawnOf(s.sql, id))!, r, then)).toEqual({ ok: true, settled: true });
        expect((await side(s.sql, id, "w")).x).toEqual(x);
        expect((await side(s.sql, id, "b")).x).toBeUndefined();
      }
    });

    it("the rest of a game that differed comes after every game's draw", async () => {
      const s = await setup();
      const ids: string[] = [];
      for (let i = 0; i < 4; i++) ids.push(await agreed(s, line(38 + i), T0 + i * MIN, honest));
      const drawn = await Promise.all(ids.map((id) => drawnOf(s.sql, id)));
      // (The two oldest differ.)
      for (const i of [0, 1]) {
        const moves = (await residentsJudgeList(s.sql, 20, due)).games.find((g) => g.game === ids[i])!.moves;
        const all = reports(moves, { w: () => engine, b: () => engine });
        await residentJudging(s.sql, { game: ids[i], reports: Object.fromEntries(drawn[i]!.map((p) => [String(p), all[String(p)]!])), version: BUILD }, due);
      }
      const list = async (n: number) => (await residentsJudgeList(s.sql, n, due)).games.map((g) => [g.game, g.plies.length]);
      const whole = duelJudgePlies(line(38)).length - 2 * SPOT;
      expect(await list(20)).toEqual([[ids[2], 2 * SPOT], [ids[3], 2 * SPOT], [ids[0], whole], [ids[1], whole]]);
      expect(await list(3)).toEqual([[ids[2], 2 * SPOT], [ids[3], 2 * SPOT], [ids[0], whole]]);
      expect(await list(2)).toEqual([[ids[2], 2 * SPOT], [ids[3], 2 * SPOT]]);
    });

    it("prices asked for before our scores changed a side's moves are refused, and asked for again at once; one from a program that sends no time is taken", async () => {
      const g = await game(42);
      const first = (await residentsHumanList(g.sql, 20)).sides;
      for (const a of first) await residentHuman(g.sql, { game: g.id, side: a.side, level: a.level, failed: true }, due);
      // (A side's prices are on their way as ours land.)
      await g.says(g.sql, g.drawn, [...g.drawn]);
      await g.says(g.sql, g.rest);
      const post = (a: (typeof first)[number], fixed: number | undefined, extra: object = { prices: Object.fromEntries(a.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) }) => residentHuman(g.sql, { game: g.id, side: a.side, level: a.level, fixed, ...extra }, due);
      for (const a of first) {
        expect(a.fixed).toBeUndefined();
        expect(await post(a, 0)).toMatchObject({ ok: false, status: 409 });
        expect(await post(a, 0, { failed: true })).toMatchObject({ ok: false, status: 409 });
        expect((await side(g.sql, g.id, a.side)).h).toBeUndefined();
        expect((await side(g.sql, g.id, a.side)).hf).toBeUndefined();
      }
      const again = (await residentsHumanList(g.sql, 20)).sides;
      expect(again.map((a) => a.fixed)).toEqual([due, due]);
      expect(await post(again[0]!, again[0]!.fixed)).toMatchObject({ ok: true });
      expect(await post(again[1]!, undefined)).toEqual({ ok: true, done: true });
    });

    it("the digest: corrected games and waiting draws are counted on their own, and a late correction is no warning", async () => {
      const g = await game(43);
      const later = T0 + (FAIRPLAY.duel.alertHours + 14) * 60 * MIN;
      await price(g.sql, { w: PLAIN, b: PLAIN }, due);
      expect(await duelDigestLine(g.sql, later)).toContain(`0 games waiting for the human-move check's prices; 1 settled games waiting for our program's own scores (the longest ${FAIRPLAY.duel.alertHours + 14} h).`);
      await g.says(g.sql, g.drawn, [...g.drawn]);
      await g.says(g.sql, g.rest);
      const said = await duelDigestLine(g.sql, later);
      expect(said).toContain("0 games waiting for the human-move check's prices, 1 to price again.");
      expect(said).not.toContain("⚠️");
      // (A game never priced that long still warns.)
      await game(44).then(async (x) => expect(await duelDigestLine(x.sql, later)).toMatch(/^⚠️ .* 1 games waiting for the human-move check's prices \(settled the longest \d+ h ago\)/));
    });

    it("games priced again never hold up a newer game's first prices", async () => {
      const s = await setup();
      const tried = new Map<string, number>();
      const api = {
        request: async (method: string, path: string, o: { body?: unknown } = {}) =>
          path.includes("/human") ? { status: 200, body: method === "GET" ? await residentsHumanList(s.sql, 3) : await residentHuman(s.sql, o.body, due) } : { status: 200, body: { sides: [] } },
      } as unknown as Parameters<typeof humanPass>[0];
      const work = { start: async () => {}, price: async (a: { plies: { ply: number }[] }) => Object.fromEntries(a.plies.map((p) => [String(p.ply), [0.5, 0.3, 0.5]])), deep: async () => ({ scores: {}, prices: {} }), reset: () => {} } as unknown as Parameters<typeof humanPass>[2];
      const pass = () => humanPass(api, { stopping: () => false, error: () => {}, log: () => {}, paused: () => {} }, work, tried);
      const old = [await agreed(s, line(34), T0, honest), await agreed(s, line(35), T0 + MIN, honest)];
      while (await pass());
      for (const id of old) expect((await row(s.sql, id))!.human_wait).toBe(0);
      await program(s.sql, {}, { w: () => engine, b: () => engine }, due);
      for (const id of old) expect((await row(s.sql, id))!.human_wait).toBe(2);
      const newer = await agreed(s, line(36), T0 + 5 * MIN, honest);
      // (The newer game's two sides first, though it ended last.)
      expect((await residentsHumanList(s.sql, 20)).sides.map((a) => a.game)).toEqual([newer, newer, old[0], old[0], old[1], old[1]]);
      for (let i = 0; i < 4; i++) await pass();
      for (const id of [...old, newer]) expect((await row(s.sql, id))!.human_wait).toBe(0);
    });

    it("a side priced again after a failed try, as our numbers land: the corrected ply always stays on the pricing list", async () => {
      for (let seed = 0; seed < 40; seed++) {
        const g = await game(37);
        const asks = (await residentsHumanList(g.sql, 20)).sides;
        for (const a of asks) await residentHuman(g.sql, { game: g.id, side: a.side, level: a.level, failed: true }, due);
        const answer = (q: Sql, a: (typeof asks)[number]) => residentHuman(q, { game: g.id, side: a.side, level: a.level, prices: Object.fromEntries(a.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) }, due);
        await answer(g.sql, asks[0]!);
        const off = g.drawn.find((p) => (p % 2 ? "b" : "w") === asks[0]!.side)!;
        await g.says(g.sql, g.drawn, [off]);
        // (At the same instant: the rest of ours, the last side's prices, and the list read by another of the program's loops.)
        await inOrder(g.sql, mulberry32(seed), [(q) => g.says(q, g.rest), (q) => answer(q, asks[1]!), (q) => residentsHumanList(q, 20)]);
        const r = (await row(g.sql, g.id))!;
        const priced = JSON.parse(r.checked!)[asks[0]!.side].h.v[String(off)];
        if (!r.judged) expect([priced === undefined, r.human_wait > 0], `order ${seed}`).toEqual([true, true]);
      }
    }, 30_000);

    it("devices' numbers packed before an update, with fewer entries, are no difference: nobody is charged, and the rest isn't asked for", async () => {
      const g = await game(32);
      const j = JSON.parse((await row(g.sql, g.id))!.judged!);
      for (const c of ["w", "b"]) for (const p of Object.keys(j[c])) j[c][p] = j[c][p].slice(0, 10);
      await g.sql.run("UPDATE ranked_1v1_games SET judged = ? WHERE id = ?", JSON.stringify(j), g.id);
      await price(g.sql, { w: PLAIN, b: PLAIN }, due);
      expect(await g.says(g.sql, g.drawn)).toEqual({ ok: true, settled: true });
      for (const c of ["w", "b"] as const) expect((await side(g.sql, g.id, c)).x).toBeUndefined();
      expect(await g.list()).toEqual([]);
    });

    it("both devices posting at the same instant: the game settles once, with one draw", async () => {
      const s = await setup();
      const moves = line(24);
      const r = reports(moves, honest);
      for (let seed = 0; seed < 30; seed++) {
        const id = await s.play(moves, T0 + seed * MIN);
        const seen = new Set<string>();
        const sql: Sql = { ...s.sql, first: (async (q: string, ...v: never[]) => { const out = await s.sql.first(q, ...v); const d = await drawnOf(s.sql, id); if (d) seen.add(JSON.stringify(d)); return out; }) as never };
        await inOrder(sql, mulberry32(seed), [s.ann, s.bob].map((u) => (q: Sql) => post(q, u, id, r, T0 + seed * MIN + 1)));
        expect((await row(s.sql, id))!.fair_at).toBe(T0 + seed * MIN + 1);
        expect([...seen], `order ${seed}`).toHaveLength(1);
        expect(JSON.parse([...seen][0]!)).toHaveLength(2 * SPOT);
      }
    });

    it("a price or a deep read at the same instant as our numbers: none is lost, and no price stays for moves it wasn't asked about", async () => {
      let waited = 0;
      for (let seed = 0; seed < 24; seed++) {
        const g = await game(25);
        const off = g.drawn[0]!;
        const c = off % 2 ? "b" : "w";
        await g.says(g.sql, g.drawn, [off]);
        const near = (x: { m: unknown[][] }) => JSON.stringify(x.m.find((p) => p[0] === off)!.slice(8, 10));
        const old = near(await side(g.sql, g.id, c));
        const asked = (await residentsHumanList(g.sql, 20)).sides;
        const ask = asked.find((a) => a.side === c)!;
        const wants = (await residentsDeepList(g.sql, 20, due)).sides.find((a) => a.side === c)!;
        // (The other side priced already, so this price is the last one waited for.)
        for (const a of asked.filter((x) => x.side !== c)) await residentHuman(g.sql, { game: g.id, side: a.side, level: a.level, prices: Object.fromEntries(a.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) }, due);
        const priced = Object.fromEntries(ask.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]]));
        const fens = duelPositions(g.moves);
        const scores = Object.fromEntries(wants.plies.map((p) => [String(p.ply), legalMoves(fens[p.ply]!).slice(0, 3).concat(g.moves[p.ply]!).filter((m, i, a) => a.indexOf(m) === i).map((m) => [m, 0.5])]));
        const outs = await inOrder(g.sql, mulberry32(seed), [
          (q) => g.says(q, g.rest),
          (q) => residentHuman(q, { game: g.id, side: c, level: ask.level, prices: priced }, due),
          (q) => residentDeep(q, { game: g.id, side: c, level: wants.level, scores, prices: Object.fromEntries(wants.plies.map((p) => [String(p.ply), [0.5, 0.3, 0.5]])) }, due),
        ]);
        expect(outs).toEqual([{ ok: true, settled: true }, expect.objectContaining({ ok: true }), { ok: true, done: true }]);
        // (Ours may have waited for that price: the lists' next reads take them in, and the ply is priced again.)
        if ((await row(g.sql, g.id))!.judged) waited++;
        await residentsHumanList(g.sql, 20);
        expect(await g.list()).toEqual([]);
        await price(g.sql, { w: RARE, b: RARE }, due);
        const x = await side(g.sql, g.id, c);
        expect(x.n, `order ${seed}`).toMatchObject({ agreed: 0, spot: [SPOT, SPOT] });
        expect(x.dm).toBeTruthy();
        expect(near(x)).not.toBe(old);
        expect(x.h.v[String(off)][0], `order ${seed}`).toBe(RARE[0]);
        expect((await row(g.sql, g.id))!.judged).toBeNull();
      }
      expect(waited).toBeGreaterThan(0);
      expect(waited).toBeLessThan(24);
    }, 30_000);

    it("ours the same, at the same instant as a price and a deep read: all three are kept", async () => {
      for (let seed = 0; seed < 24; seed++) {
        const g = await game(30);
        const [human, wants] = [(await residentsHumanList(g.sql, 20)).sides[0]!, (await residentsDeepList(g.sql, 20, due)).sides[0]!];
        const at = (plies: readonly { ply: number }[]) => Object.fromEntries(plies.map((p) => [String(p.ply), [0.5, 0.3, 0.5]]));
        const scores = Object.fromEntries(wants.plies.map((p) => [String(p.ply), [[g.moves[p.ply]!, 0.5]]]));
        await inOrder(g.sql, mulberry32(seed), [
          (q) => g.says(q, g.drawn),
          (q) => residentHuman(q, { game: g.id, side: human.side, level: human.level, prices: at(human.plies) }, due),
          (q) => residentDeep(q, { game: g.id, side: wants.side, level: wants.level, scores, prices: at(wants.plies) }, due),
        ]);
        expect(await g.list()).toEqual([]);
        expect((await side(g.sql, g.id, wants.side)).dm, `order ${seed}`).toBeTruthy();
        expect((await side(g.sql, g.id, human.side)).h, `order ${seed}`).toBeTruthy();
        for (const c of ["w", "b"] as const) expect((await side(g.sql, g.id, c)).n.spot, `order ${seed}`).toEqual([SPOT, SPOT]);
        expect((await row(g.sql, g.id))!.judged).toBeNull();
      }
    }, 30_000);

    it("nothing is drawn in a game settled with plies nobody scored (our program's late numbers are for those), or with a player nobody checks", async () => {
      const s = await setup();
      const moves = line(31);
      const id = await s.play(moves, T0);
      const r = reports(moves, honest);
      await post(s.sql, s.ann, id, { ...r, "8": report(duelPositions(moves)[8]!, moves[8]!, engine) }, T0 + MIN);
      await post(s.sql, s.bob, id, r, T0 + MIN);
      expect(await duelRun(s.sql, T0 + 25 * 60 * MIN)).toEqual({ settled: 1 });
      expect((await side(s.sql, id, "w")).n).toMatchObject({ missing: 1 });
      expect((await row(s.sql, id))!.judged).toBeNull();
      // (Nor in one with a player nobody checks: here Ann, locked in the pool once her device had posted.)
      const next = await s.play(moves, T0 + 60 * MIN);
      await post(s.sql, s.ann, next, r, T0 + 61 * MIN);
      await setCase(s.sql, s.ann.id, "pool", "detection", "test", T0 + 61 * MIN, null, "1v1");
      expect(await lockPool(s.sql, s.ann.id, T0 + 61 * MIN)).toBe(true);
      expect(await post(s.sql, s.bob, next, r, T0 + 62 * MIN)).toEqual({ ok: true, settled: true });
      expect((await row(s.sql, next))!.judged).toBeNull();
    });

    it("points, ranks, and the game's settling never wait for it, nor for a program that's away; a decision already taken stands", async () => {
      const s = await setup();
      // (Past their placements, so a game moves points.)
      await s.play(line(26), T0 - 60 * MIN);
      await s.sql.run("UPDATE ranked_1v1 SET games = 30, ladder = 1000, peak = 1000");
      const moves = line(27);
      const id = await s.play(moves, T0);
      const before = await ranks(s.sql, id);
      expect(before[0]).toEqual({ white_points: expect.any(Number), black_points: expect.any(Number) });
      const r = reports(moves, honest);
      for (const u of [s.ann, s.bob]) await post(s.sql, u, id, r, T0 + MIN);
      expect((await row(s.sql, id))!.fair_at).toBe(T0 + MIN);
      await setCase(s.sql, s.ann.id, "pool", "detection", "test", T0 + 2 * MIN, null, "1v1");
      await price(s.sql, { w: PLAIN, b: PLAIN }, due);
      const after = await ranks(s.sql, id);
      expect(after[0]).toEqual(before[0]);
      const off = (await drawnOf(s.sql, id))![0]!;
      await program(s.sql, { [id]: moves }, { w: (p) => (p === off ? engine : human(p)), b: (p) => (p === off ? engine : human(p)) }, due);
      await price(s.sql, { w: PLAIN, b: PLAIN }, due);
      expect((await row(s.sql, id))!.judged).toBeNull();
      expect(await ranks(s.sql, id)).toEqual(after);
      expect((await caseOf(s.sql, s.ann.id))!.status).toBe("pool");
    });

    it("listed after every other game our program is asked for; old numbers of a settled game nothing was drawn in are cleared", async () => {
      const g = await game(28);
      const other = line(29);
      const late = await g.play(other, T0 + 5 * MIN);
      expect((await residentsJudgeList(g.sql, 20, due + 10 * MIN)).games.map((x) => x.game)).toEqual([late, g.id]);
      expect((await residentsJudgeList(g.sql, 1, due + 10 * MIN)).games.map((x) => x.game)).toEqual([late]);
      await g.sql.run("UPDATE ranked_1v1_games SET judged = json_remove(judged, '$.s') WHERE id = ?", g.id);
      expect((await residentsJudgeList(g.sql, 20, T0)).games).toEqual([]);
      expect((await row(g.sql, g.id))!.judged).toBeNull();
    });
  });

  it("two builds are a missing check, never a dispute: our program scores every ply, and nobody is charged though the numbers differ", async () => {
    const { sql, ann, bob, play } = await setup();
    const moves = line(3);
    const id = await play(moves, T0);
    // (Ann's app is an older build whose numbers differ for her ply 8.)
    const honest = reports(moves, { w: human, b: human });
    await post(sql, ann, id, { ...honest, "8": report(duelPositions(moves)[8]!, moves[8]!, engine) }, T0 + MIN, OLD);
    await post(sql, bob, id, honest, T0 + MIN);
    expect((await row(sql, id))!.fair_at).toBeNull();
    // (Not before the devices' wait: then every ply goes to our program.)
    expect((await residentsJudgeList(sql, 20, T0 + 10 * MIN)).games).toEqual([]);
    const list = (await residentsJudgeList(sql, 20, due)).games;
    expect(list).toEqual([{ game: id, moves, plies: duelJudgePlies(moves) }]);
    await program(sql, { [id]: moves }, { w: human, b: human }, due);
    expect((await row(sql, id))!.fair_at).toBe(due);
    const w = await side(sql, id, "w");
    expect(w.n).toMatchObject({ agreed: 0, ours: duelJudgePlies(moves).filter((p) => p % 2 === 0).length, missing: 0 });
    expect(w.n.builds).toBeGreaterThan(0);
    expect(w.x).toBeUndefined();
    expect((await side(sql, id, "b")).x).toBeUndefined();
  });

  it("a device that lies on the same build: our program's numbers stand, and only that device's owner is charged", async () => {
    const { sql, ann, bob, play } = await setup();
    const moves = line(4);
    const id = await play(moves, T0);
    const honest = reports(moves, { w: human, b: human });
    // Ann's device says her ply 8 was the engine's best (a forged number for her own move), and sends one report that's nonsense.
    const forged = { ...honest, "8": report(duelPositions(moves)[8]!, moves[8]!, engine), "9": { top: [{ move: "zz", expected: 2 }], extra: [] } };
    expect(await post(sql, ann, id, forged, T0 + MIN)).toEqual({ ok: true, settled: false });
    expect(await post(sql, bob, id, honest, T0 + MIN)).toEqual({ ok: true, settled: false });
    // Our program is asked for exactly the two plies the devices didn't agree on.
    expect((await residentsJudgeList(sql, 20, due)).games).toEqual([{ game: id, moves, plies: [8, 9] }]);
    await program(sql, { [id]: moves }, { w: human, b: human }, due);
    const w = await side(sql, id, "w");
    expect(w.n).toMatchObject({ ours: 1 + FAIRPLAY.duel.spotPlies, missing: 0 });
    expect(w.x).toEqual({ own: 1, theirs: 0 });
    // (Her ply 8 reads as it was played: our program's number.)
    expect(w.m.find((p: unknown[]) => p[0] === 8)).toEqual(JSON.parse(JSON.stringify(w.m.find((p: unknown[]) => p[0] === 8))));
    // Bob's ply 9: Ann's device never sent a number that held together, his own matched ours: nobody lied.
    expect((await side(sql, id, "b")).x).toBeUndefined();
    // (Settled by our program: the deep check isn't asked for the lie, only as for any new account's game.)
    expect((await side(sql, id, "w")).want).toBe("a new or fast-rising account");
    const d = (await caseDetail(sql, ann.id))!;
    expect(d.duels[0]!.check!.lies).toEqual({ own: 1, theirs: 0 });
    // (Each device's app version is kept on the side for a person: the #1127 review's N1.)
    expect(d.duels[0]!.check!.apps).toEqual({ own: "test", theirs: "test" });
  });

  it("differences against two different opponents are never a watch while disputeWatch is off (the #1127 review's S1)", async () => {
    const { sql, ann, bob, play } = await setup();
    const cat = (await createGuest(sql, T0, "Cat")).user;
    for (const [k, opp] of [[0, bob], [1, cat]] as const) {
      const moves = line(70 + k);
      const id = await play(moves, T0 + k * 10 * MIN, { w: ann.id, b: opp.id });
      // Ann's device says her own (human) moves were the engine's best; the other device scores them as they were.
      await post(sql, opp, id, reports(moves, { w: human, b: human }), T0 + k * 10 * MIN + MIN);
      await post(sql, ann, id, reports(moves, { w: () => engine, b: human }), T0 + k * 10 * MIN + MIN);
      await program(sql, { [id]: moves }, { w: human, b: human }, T0 + k * 10 * MIN + (FAIRPLAY.duel.settleMinutes + 1) * MIN);
      expect((await side(sql, id, "w")).x.own).toBeGreaterThan(0);
    }
    await price(sql, { w: PLAIN, b: PLAIN }, T0 + 60 * MIN);
    const v = (await duelRelevel(sql, ann.id, T0 + 61 * MIN))!.verdict;
    expect(v).toMatchObject({ level: "none", signals: { disputes: 2 } });
    expect((await caseOf(sql, ann.id))?.status ?? null).toBeNull();
    // (Bob and Cat told no lies.)
    expect((await duelRelevel(sql, bob.id, T0 + 61 * MIN))!.verdict.signals.disputes).toBe(0);
  });

  it("one device never answers: after the devices' wait our program scores every ply, and nobody is charged", async () => {
    const { sql, bob, play } = await setup();
    const moves = line(5);
    const id = await play(moves, T0);
    await post(sql, bob, id, reports(moves, { w: human, b: human }), T0 + MIN);
    expect((await residentsJudgeList(sql, 20, T0 + 10 * MIN)).games).toEqual([]);
    expect((await residentsJudgeList(sql, 20, due)).games[0]!.plies).toEqual(duelJudgePlies(moves));
    await program(sql, { [id]: moves }, { w: human, b: human }, due);
    for (const c of ["w", "b"] as const) {
      const s = await side(sql, id, c);
      expect(s.n).toMatchObject({ agreed: 0, missing: 0 });
      expect(s.n.ours).toBeGreaterThan(0);
      expect(s.x).toBeUndefined();
    }
  });

  it("our program never comes: past its wait the game settles with those plies left out, the side asks for the deep check, and late numbers still count", async () => {
    const { sql, bob, play } = await setup();
    const moves = line(6);
    const id = await play(moves, T0);
    await post(sql, bob, id, reports(moves, { w: human, b: human }), T0 + MIN);
    expect(await duelRun(sql, due)).toEqual({ settled: 0 });
    const late = T0 + (FAIRPLAY.duel.programWaitHours * 60 + 1) * MIN;
    expect(await duelRun(sql, late)).toEqual({ settled: 1 });
    const w = await side(sql, id, "w");
    expect(w.n.missing).toBe(duelJudgePlies(moves).filter((p) => p % 2 === 0).length);
    expect(w.want).toMatch(/nobody scored/);
    expect((await row(sql, id))!.server_wait).toBeGreaterThan(0);
    // (Our program comes back: its late numbers fill the side, and it stops waiting for that reason.)
    await program(sql, { [id]: moves }, { w: human, b: human }, late + MIN);
    const after = await side(sql, id, "w");
    expect(after.n).toMatchObject({ missing: 0 });
    expect(String(after.want ?? "")).not.toMatch(/nobody scored/);
  });

  it("a late number takes its true place in the pricing list: after every first price once the side's other plies were priced, first if none were", async () => {
    for (const priced of [true, false]) {
      const { sql, ann, bob, play } = await setup();
      const moves = line(45);
      const id = await play(moves, T0);
      const { "8": last, ...short } = reports(moves, { w: human, b: human });
      for (const u of [ann, bob]) await post(sql, u, id, short, T0 + MIN);
      const late = T0 + (FAIRPLAY.duel.programWaitHours * 60 + 1) * MIN;
      await duelRun(sql, late);
      if (priced) await price(sql, { w: PLAIN, b: PLAIN }, late);
      await residentJudging(sql, { game: id, reports: { "8": last }, version: BUILD }, late);
      expect((await row(sql, id))!.human_wait).toBe(priced ? 2 : 1);
      await residentsHumanList(sql, 20);
      expect((await row(sql, id))!.human_wait).toBe(priced ? 2 : 1);
    }
  });

  it("a side settled before theory was left out, its missing count holding theory plies: late numbers for the plies still scored clear it (review of #1131, finding 3)", async () => {
    const { sql, bob, play } = await setup();
    const moves = line(6);
    const id = await play(moves, T0);
    await post(sql, bob, id, reports(moves, { w: human, b: human }), T0 + MIN);
    const late = T0 + (FAIRPLAY.duel.programWaitHours * 60 + 1) * MIN;
    expect(await duelRun(sql, late)).toEqual({ settled: 1 });
    // (The older server also counted White's plies in theory as missing: three more than the list holds now.)
    const checks = JSON.parse((await row(sql, id))!.checked!);
    checks.w.n.missing += 3;
    await sql.run("UPDATE ranked_1v1_games SET checked = ? WHERE id = ?", JSON.stringify(checks), id);
    await program(sql, { [id]: moves }, { w: human, b: human }, late + MIN);
    const after = await side(sql, id, "w");
    expect(after.n).toMatchObject({ missing: 0 });
    expect(after.want).toBeUndefined();
    expect((await residentsJudgeList(sql, 20, late + 2 * MIN)).games).toEqual([]);
  });

  it("two accounts on one device: no device's number counts; our program scores every ply and nobody is charged (S5)", async () => {
    const { sql, ann, bob, play } = await setup();
    await sql.run("INSERT INTO fairplay_devices (user_id, device, first_seen, last_seen) VALUES (?, 'D1', ?, ?), (?, 'D1', ?, ?)", ann.id, T0, T0, bob.id, T0, T0);
    const moves = line(7);
    const id = await play(moves, T0);
    const r = reports(moves, { w: () => engine, b: human });
    await post(sql, ann, id, r, T0 + MIN);
    expect(await post(sql, bob, id, r, T0 + MIN)).toEqual({ ok: true, settled: false });
    await program(sql, { [id]: moves }, { w: human, b: human }, due);
    const w = await side(sql, id, "w");
    expect(w).toMatchObject({ sd: 1, n: { agreed: 0, missing: 0 } });
    expect(w.x).toBeUndefined();
  });

  it("only a player in the game posts; a game from before the checks takes nothing", async () => {
    const { sql, play } = await setup();
    const eve = (await createGuest(sql, T0, "Eve")).user;
    const moves = line(8);
    const id = await play(moves, T0);
    expect(await post(sql, eve, id, {}, T0)).toMatchObject({ ok: false, status: 404 });
    expect(await acceptJudging(sql, eve, { nope: 1 }, T0)).toMatchObject({ ok: false, status: 400 });
    await sql.run("UPDATE ranked_1v1_games SET pre = NULL WHERE id = ?", id);
    expect(await duelRun(sql, T0 + 48 * 60 * MIN)).toMatchObject({ settled: 0 });
  });
});

describe("games against a resident (the review of #1120, M3)", () => {
  it("both devices are asked as in any game, and the numbers used are our residents' program's, counted as ours", async () => {
    const { sql, ann, bob, play } = await setup();
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", bob.id);
    const moves = line(90);
    const id = await play(moves, T0);
    const req = judgeRequest(id, moves);
    expect(await judgeAsks(sql, { id, moves, players: { w: ann.id, b: bob.id } })).toEqual({ w: req, b: req });
    const list = await residentsJudgeList(sql);
    expect(list.games).toEqual([{ game: id, moves, plies: duelJudgePlies(moves).filter((p) => p % 2 === 0) }]);
    // Ann's own post changes nothing (the resident's numbers are ours).
    const before = await row(sql, id);
    expect(await post(sql, ann, id, reports(moves, { w: human, b: human }), T0 + MIN)).toEqual({ ok: true, settled: false });
    expect(await row(sql, id)).toEqual(before);
    expect(before!.fair_at).toBeNull();
    expect(await residentJudging(sql, { game: id, reports: reports(moves, { w: () => engine, b: human }), version: { engine: duelJudgeVersion() } }, T0 + 2 * MIN)).toEqual({ ok: true, settled: true });
    await price(sql, { w: RARE, b: PLAIN }, T0 + 3 * MIN);
    expect(await side(sql, id, "w")).toMatchObject({ src: "resident", done: true, n: { agreed: 0, ours: list.games[0]!.plies.length, missing: 0 } });
    expect(JSON.parse((await row(sql, id))!.checked!).b).toBeUndefined();
    expect((await caseOf(sql, ann.id))?.status).toBe("pool");
    expect((await residentsJudgeList(sql)).games).toEqual([]);
  });

  it("a game it hasn't scored waits programWaitHours; two residents' games settle with nothing to check, and the program never speaks there", async () => {
    const { sql, ann, bob, play } = await setup();
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", bob.id);
    const id = await play(line(92), T0);
    expect(await duelRun(sql, due)).toMatchObject({ settled: 0 });
    expect(await duelRun(sql, T0 + (FAIRPLAY.duel.programWaitHours * 60 + 1) * MIN)).toMatchObject({ settled: 1 });
    expect(await side(sql, id, "w")).toMatchObject({ src: "resident", want: expect.stringMatching(/nobody scored/) });
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", ann.id);
    const moves = line(93);
    const both = await play(moves, T0 + 10 * MIN);
    const req = judgeRequest(both, moves);
    expect(await judgeAsks(sql, { id: both, moves, players: { w: ann.id, b: bob.id } })).toEqual({ w: req, b: req });
    expect((await row(sql, both))!.fair_at).not.toBeNull();
    expect(await residentJudging(sql, { game: both, reports: {} }, T0 + 11 * MIN)).toMatchObject({ ok: false, status: 404 });
  });
});

describe("a resident retired (residents.ts retireResidents)", () => {
  it("a check waiting on a game against it still finishes, and a game going on as it's retired is recorded and rated as ever", async () => {
    const { sql, ann, bob, play } = await setup();
    await sql.run("UPDATE users SET resident = 1, email = 'old@resident.hunchess' WHERE id = ?", bob.id);
    const moves = line(90);
    const waiting = await play(moves, T0);
    await sql.run("INSERT INTO meta (key, value) VALUES ('residents:roster', ?)", JSON.stringify({ number: 1, residents: [{ name: "Quiet Rook", seed: "x", email: "quietrook@resident.hunchess" }] }));
    expect(await retireResidents(sql, T0 + MIN)).toBe(1);
    // (Ended after the closing: rated for both, as any game.)
    const games = async (id: string) => (await sql.first<{ games: number }>("SELECT games FROM ranked_1v1 WHERE user_id = ?", id))!.games;
    const before = [await games(ann.id), await games(bob.id)];
    const later = await play(line(91), T0 + 10 * MIN);
    expect([await games(ann.id), await games(bob.id)]).toEqual(before.map((n) => n + 1));
    expect(await sql.first("SELECT unrated FROM ranked_1v1_games WHERE id = ?", later)).toEqual({ unrated: null });
    expect((await residentsJudgeList(sql)).games.map((g) => g.game).sort()).toEqual([waiting, later].sort());
    for (const [id, m] of [[waiting, moves], [later, line(91)]] as const) {
      expect(await residentJudging(sql, { game: id, reports: reports(m, { w: () => engine, b: human }), version: { engine: duelJudgeVersion() } }, T0 + 20 * MIN)).toEqual({ ok: true, settled: true });
    }
    await price(sql, { w: RARE, b: PLAIN }, T0 + 21 * MIN);
    expect(await side(sql, waiting, "w")).toMatchObject({ src: "resident", done: true, n: { missing: 0 } });
    expect((await caseOf(sql, ann.id))?.status).toBe("pool");
    expect(await caseOf(sql, bob.id)).toBeNull();
  });
});

describe("a flag from the games, for a person", () => {
  it("engine-like games put the player in the silent pool (HunChess AntiCheat: nothing held), listed on the 1 v 1 tab with their signals; never a ban", async () => {
    const s = await setup();
    for (let k = 0; k < 8; k++) {
      await agreed(s, line(10 + k), T0 + k * 10 * MIN);
      await price(s.sql, { w: RARE, b: PLAIN }, T0 + k * 10 * MIN + 2 * MIN);
    }
    const c = await caseOf(s.sql, s.ann.id);
    expect(c?.status).toBe("pool");
    const pooled = await s.sql.first<{ reason: string }>("SELECT reason FROM fairplay_log WHERE user_id = ? AND action = 'pool'", s.ann.id);
    expect(pooled?.reason).toMatch(/^1 v 1: \d+ games/);
    expect(await eligibleForRanked(s.sql, s.ann.id)).toBe(true);
    expect(await caseOf(s.sql, s.bob.id)).toBeNull();
    const list = await duelFlagList(s.sql);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ userId: s.ann.id, level: "review", status: "pool" });
    expect(list[0]!.score).toBe(list[0]!.signals!.evidence);
    const page = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 90 * MIN }))!;
    expect(page.duel).toMatchObject({ level: "review" });
    // The case page's first line, in plain words (Dec 23).
    expect(caseLine(page, null, false, T0 + 90 * MIN)).toMatch(/^1 v 1: moves an engine plays and people rarely do, (in one of|over) \d+ games, [\d.]+ times the review bar of [\d.]+\.$/);
  });

  it("the full file reads the same checked games (Jan 1): the engine user's far above 0, their opponent's not; one not checked yet is missing", async () => {
    // (Reviewed, not pooled: a locked player's games aren't scored.)
    using _ = enforcement("review");
    const s = await setup();
    for (let k = 0; k < 5; k++) {
      await agreed(s, line(10 + k), T0 + k * 10 * MIN);
      await price(s.sql, { w: RARE, b: PLAIN }, T0 + k * 10 * MIN + 2 * MIN);
    }
    await s.play(line(40), T0 + 90 * MIN);
    const [ann, bob] = [(await fileNow(s.sql, s.ann.id, T0 + 100 * MIN))!, (await fileNow(s.sql, s.bob.id, T0 + 100 * MIN))!];
    const every = (f: typeof ann) => f.readings.find((r) => r.name === "1 v 1, against their level")!;
    expect(every(ann).evidence).toBeGreaterThan(10);
    expect(every(ann).said).toMatch(/^In their newest \d games of 1 v 1, \d+ moves measured against a person at \d+( to \d+)? are more than 1,000 times likelier from an engine user/);
    expect(every(bob).evidence).toBeLessThan(3);
    expect(ann.missing).toContain("1 game of 1 v 1 still waiting for some of its numbers.");
  });

  it("the case page's 1 v 1 level: one line open, the numbers folded without the case's reason again, and the games that were read before the ones that weren't", async () => {
    const s = await setup();
    for (let k = 0; k < 8; k++) {
      await agreed(s, line(10 + k), T0 + k * 10 * MIN);
      await price(s.sql, { w: RARE, b: PLAIN }, T0 + k * 10 * MIN + 2 * MIN);
    }
    // (Two newer games, not checked yet.)
    for (const k of [40, 41]) await s.play(line(k), T0 + (90 + k) * MIN);
    const d = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 140 * MIN }))!;
    expect(d.duels.slice(0, 2).map((g) => !!g.check)).toEqual([false, false]);
    // (Two pool games past the lock's bar lock Ann, and nobody reads a locked player's games: some of the older ones aren't read either.)
    const read = d.duels.filter((g) => g.check).length;
    expect(read).toBeGreaterThan(1);
    const html = casePage(d, null, { block: null, nameHeld: null, log: [] });
    const card = /<div class="card"><b>1 v 1 level:[\s\S]*?<\/details><\/div>/.exec(html)![0];
    const text = (h: string) => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    const open = text(card.replace(/<details[\s\S]*?<\/details>/, ""));
    expect(open).toMatch(/^1 v 1 level: review · [\d.]+ times the review bar of [\d.]+ · \d+ of 10 games read Weigh their 1 v 1 games now$/);
    expect(open).toContain(`· ${read} of 10 games read`);
    expect(card).toContain("<details><summary>The full numbers</summary>");
    expect(card).toMatch(/evidence <b>[\d.]+<\/b>/);
    // (Why the level stands is in the fold; what the case's full reason says already, just above, isn't said again.)
    const plain = (h: string) => text(h).replace(/&#39;/g, "'");
    const why = d.duel!.reasons;
    expect(why.length).toBeGreaterThan(1);
    const said = casePage({ ...d, case: { ...d.case!, reason: why.join("; ") } }, null, { block: null, nameHeld: null, log: [] });
    for (const r of why) {
      expect(plain(card)).toContain(r);
      expect(plain(said).split(r).length - 1, r).toBe(1);
    }
    // Read first (newest first), then "Not checked yet" (newest first).
    const at = (id: string) => html.indexOf(`<b>1 v 1</b> ${id.slice(0, 5)}`);
    const want = [...d.duels.filter((g) => g.check), ...d.duels.filter((g) => !g.check)].map((g) => at(g.id));
    expect(want).toEqual([...want].sort((a, b) => a - b));
    expect(want[0]).toBeGreaterThan(0);
  });

  it("a person's Clear: off the 1 v 1 tab at once, and the games before it never counted again", async () => {
    const s = await setup();
    for (let k = 0; k < 6; k++) {
      await agreed(s, line(20 + k), T0 + k * 10 * MIN);
      await price(s.sql, { w: RARE, b: PLAIN }, T0 + k * 10 * MIN + 2 * MIN);
    }
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    await decide(s.sql, s.ann.id, "clear", "admin:someone", "a strong player; the games look human to me", T0 + 70 * MIN);
    expect(await duelFlagList(s.sql)).toEqual([]);
    expect((await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 71 * MIN }))!.duel).toMatchObject({ level: "none", signals: { games: 0 } });
    await agreed(s, line(29), T0 + 80 * MIN);
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 81 * MIN);
    const after = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 82 * MIN }))!.duel!;
    expect(after.signals.games).toBe(1);
    expect(after.reasons.join(" ")).toMatch(/one game reads as an engine's/);
  });

  it("the tab lists reviews first, then by the level's strongest reason past its bar: a 2nd/3rd review with no main evidence isn't last (the #1155 review's S1)", async () => {
    const s = await setup();
    const cat = (await createGuest(s.sql, T0, "Cat")).user;
    const put = (id: string, level: string, score: number, strongest: { by: string; evidence: number; bar: number; over: number } | null) =>
      s.sql.run("INSERT INTO fairplay_duel (user_id, level, score, verdict, at) VALUES (?, ?, ?, ?, ?)", id, level, score, JSON.stringify({ reasons: [], signals: { evidence: score, strongest, ...(id === s.ann.id ? readings : {}) } }), T0);
    // (Ann's row carries the 2nd/3rd check, hard finds and timing, which the Signals column shows: the #1155 delta review's should 3.)
    const readings = {
      second: { evidence: 30, reviewEvidence: 25, p: 0.6, moves: 40, reviewMoves: 30 },
      rareFinds: { finds: 7, expected: 2.5, z: 2.8, moves: 50 },
      timing: { moves: 60, scored: 55, rho: 0.1, longMinusShort: null, longGood: null, slowGood: null, cv: null, fast: 0.25, recap: 1.2, score: 1.4 },
    };
    await put(s.ann.id, "review", 0, { by: "2nd/3rd choice", evidence: 30, bar: 20, over: 1.5 });
    await put(s.bob.id, "watch", 13, { by: "games", evidence: 13, bar: 10, over: 1.3 });
    await put(cat.id, "review", 15, { by: "games", evidence: 15, bar: 14, over: 1.07 });
    expect((await duelFlagList(s.sql)).map((r) => r.userId)).toEqual([s.ann.id, cat.id, s.bob.id]);
    // (The tab shows the strongest reason and its bar beside the main evidence.)
    const eric = (await createGuest(s.sql, T0, "Eric")).user;
    await s.sql.run("UPDATE users SET email = 'eric@example.com' WHERE id = ?", eric.id);
    const cookie = `hc_session=${await createSession(s.sql, eric.id, Date.now())}`;
    const page = await (await handleAdmin(new Request("https://hunchess.test/admin/fairplay?status=1v1", { headers: { cookie } }), { DB: s.d1, ADMIN_EMAILS: "eric@example.com" }))!.text();
    expect(page).toContain("30 <span class=\"muted\">(2nd/3rd choice, the bar 20)</span>");
    const dl = FAIRPLAY.duel;
    expect(page).toContain(
      ` · 2nd/3rd choice <b>30</b> over 40 moves (25 over the games a review reads) (watch ${dl.second.watch}, review ${dl.second.review}, p 60%)` +
        ` · hard finds past move ${Math.round(dl.finds.from / 2)}: 7 against 2.5 a person finds (z 2.8) over 50 moves` +
        ` · timing 1.4 over 60 moves (long thinks against loss 0.1, instant moves 25%, recaptures 1.2× their usual time)`,
    );
  });

  it("timing reads each move's clock from the game's control and think times, and the game's speed (the #1155 review's S6)", async () => {
    const s = await setup();
    const moves = line(91, 100);
    // (Rapid, 10+5: White thinks 60 s a move for 11 moves, the first untimed, then 6 s, so the bank falls a second a move from 50 s; Black
    // 3 s a move.)
    const times = moves.map((_, p) => (p % 2 ? 3000 : p / 2 < 11 ? 60_000 : 6_000));
    const id = "GRAPIDAAA-1";
    await recordDuel(s.sql, { id, players: { w: s.ann.id, b: s.bob.id }, control: "rapid", result: "1-0", reason: "resign", moves, times, startedAt: T0 - 60 * MIN, endedAt: T0 });
    const r = reports(moves, { w: human, b: human });
    await post(s.sql, s.ann, id, r, T0 + MIN);
    await post(s.sql, s.bob, id, r, T0 + MIN);
    await price(s.sql, { w: PLAIN, b: PLAIN }, T0 + 2 * MIN);
    const t = (await duelRelevel(s.sql, s.ann.id, T0 + 3 * MIN))!.verdict.signals.timing;
    // White's moves past move 8 with rapid's calm on the clock (40 s): before the bank falls under it. Blitz's 20 s, or no clock, reads more.
    const clocks = duelClocks(600_000, 5_000, times);
    const white = duelJudgePlies(moves).filter((p) => p % 2 === 0 && p >= 16);
    const calm = (sec: number) => white.filter((p) => clocks[p]! >= sec * 1000).length;
    expect(calm(FAIRPLAY.duel.timing.calm.rapid)).toBeLessThan(calm(FAIRPLAY.duel.timing.calm.blitz));
    expect(calm(FAIRPLAY.duel.timing.calm.blitz)).toBeLessThan(white.length);
    expect(t.moves).toBe(calm(FAIRPLAY.duel.timing.calm.rapid));
  });

  it("a resident is never acted on", async () => {
    const s = await setup();
    await s.sql.run("UPDATE users SET resident = 1 WHERE id = ?", s.ann.id);
    for (let k = 0; k < 8; k++) await agreed(s, line(30 + k), T0 + k * 10 * MIN);
    expect(await caseOf(s.sql, s.ann.id)).toBeNull();
    expect(await duelFlagList(s.sql)).toEqual([]);
  });
});

describe("the slow total (Fable's 1.1, Dec 2): the level reads on past the newest ten games", { timeout: 120_000 }, () => {
  /** FAIRPLAY.duel.slow for one test (`using`). */
  function slowTotal(to: Partial<typeof FAIRPLAY.duel.slow>) {
    const saved = { ...FAIRPLAY.duel.slow };
    Object.assign(FAIRPLAY.duel.slow as object, to);
    return { [Symbol.dispose]: () => void Object.assign(FAIRPLAY.duel.slow as object, saved) };
  }
  /**
   * A game both devices agree on, Ann's moves a person's; our program prices them as a person plays them, but for `dose` of
   * her moves that were the engine's best, which a person almost never finds (engine help on a move or two a game), past the first ones
   * (`guard`: a game's first moves alone never pool anyone).
   */
  async function partGame(s: Awaited<ReturnType<typeof setup>>, k: number, at: number, dose: number) {
    const id = await agreed(s, line(3000 + k), at, { w: human, b: human });
    const { sides } = await residentsHumanList(s.sql, 20);
    for (const x of sides) {
      const mine = x.game === id && x.side === "w";
      const best = mine ? x.plies.filter((p) => Math.floor(p.ply / 2) % 2 === 1).slice(FAIRPLAY.duel.guard.after).slice(0, dose).map((p) => p.ply) : [];
      await residentHuman(s.sql, { game: x.game, side: x.side, level: x.level, prices: Object.fromEntries(x.plies.map((p) => [p.ply, best.includes(p.ply) ? [RARE[0], RARE[1], RARE[0]] : [PLAIN[0], PLAIN[1], PLAIN[0]]])) }, at + 2 * MIN);
    }
    return id;
  }
  const play = async (s: Awaited<ReturnType<typeof setup>>, games: number, dose: (k: number) => number) => {
    const status: (string | null)[] = [];
    for (let k = 0; k < games; k++) {
      await partGame(s, k, T0 + k * 10 * MIN, dose(k));
      status.push((await caseOf(s.sql, s.ann.id))?.status ?? null);
      if (status.at(-1) === "pool") break;
    }
    return status;
  };

  it("engine help on a move every other game: never pooled over the newest ten alone, pooled once the older games add up; the case says why", async () => {
    const dose = (k: number) => (k % 2 ? 0 : 1);
    // (No slow total, as before Dec 2: the newest ten games never reach a review, however many are played.)
    {
      using _ = slowTotal({ games: FAIRPLAY.duel.windowGames });
      const s = await setup();
      expect((await play(s, 30, dose)).includes("pool")).toBe(false);
    }
    const s = await setup();
    const status = await play(s, 30, dose);
    expect(status.at(-1)).toBe("pool");
    expect(status.length).toBeGreaterThan(FAIRPLAY.duel.windowGames);
    const c = (await caseOf(s.sql, s.ann.id))!;
    expect(c.reason).toMatch(/the slow total: over their newest \d+ games/);
    const d = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 400 * MIN }))!;
    // (The case page reads the same games: its level is the one detection worked out.)
    expect(d.duel).toMatchObject({ level: "review" });
    expect(d.duel!.signals.slow!.games).toBeGreaterThan(FAIRPLAY.duel.windowGames);
    expect((await duelFlagList(s.sql))[0]).toMatchObject({ userId: s.ann.id, level: "review" });
    // (Bob, a person throughout, is never flagged.)
    expect(await caseOf(s.sql, s.bob.id)).toBeNull();
  });

  describe("over all its days: a cleared game leaves a summary (ranked.ts purgeDuelGames, the row's `kept`)", () => {
    const DAY = 86_400_000;
    const { games, days } = FAIRPLAY.duel.slow;
    const kept = async (sql: Sql, id: string) => (await sql.first<{ kept: string | null }>("SELECT kept FROM ranked_1v1_games WHERE id = ?", id))!.kept;
    /** The same database, with `then` run right after its first read matching `query`: what another run does between a read and a write. */
    const after = (sql: Sql, read: "all" | "first", query: RegExp, then: () => Promise<void>): Sql => {
      let done = false;
      return Object.assign(Object.create(sql) as Sql, {
        [read]: async (q: string, ...args: never[]) => {
          const got = await sql[read](q, ...args);
          if (!done && query.test(q)) {
            done = true;
            await then();
          }
          return got;
        },
      });
    };
    /** The k-th of thirty games spread evenly over the slow total's days, a little inside them. */
    const spread = (k: number) => T0 + Math.floor((k * (days - 2) * DAY) / games);
    const dose = (k: number) => (k % 2 ? 0 : 1);

    it("thirty games spread over the slow total's days are all read: the same level and evidence as clearing falls due, game by game, and a review once they add up", async () => {
      const s = await setup();
      let cleared = 0;
      let status: string | null = null;
      for (let k = 0; k < games && status !== "pool"; k++) {
        const id = await partGame(s, k, spread(k), dose(k));
        status = (await caseOf(s.sql, s.ann.id))?.status ?? null;
        // (A watch holds their games whole, as ever; the summaries are what this reads.)
        if (status === "watch") await s.sql.run("DELETE FROM fairplay_cases WHERE user_id = ?", s.ann.id);
        const now = spread(k) + 5 * MIN;
        const before = (await duelVerdict(s.sql, s.ann.id, now))!;
        await purgeDuelGames(s.sql, now);
        const after = (await duelVerdict(s.sql, s.ann.id, now))!;
        expect(after.level).toBe(before.level);
        expect(after.signals.reviewEvidence).toBeCloseTo(before.signals.reviewEvidence, 1);
        expect(after.signals.slow?.games).toBe(before.signals.slow?.games);
        expect(await kept(s.sql, id)).toBeNull();
        cleared = (await s.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE moves = '' AND kept IS NOT NULL"))!.n;
      }
      expect(status).toBe("pool");
      expect(cleared).toBeGreaterThan(0);
      expect((await caseOf(s.sql, s.ann.id))!.reason).toMatch(/the slow total: over their newest \d+ games/);
      const now = (await s.sql.first<{ at: number }>("SELECT MAX(ended_at) AS at FROM ranked_1v1_games"))!.at + 5 * MIN;
      expect((await duelVerdict(s.sql, s.ann.id, now))!.level).toBe("review");
      // (The case page reads the same summaries: its level is the one detection worked out.)
      const d = (await caseDetail(s.sql, s.ann.id, { email: false, now }))!;
      expect(d.duel).toMatchObject({ level: "review" });
      expect(d.duel!.signals.slow!.older).toBeGreaterThan(0);
      // (Without the summaries the same games don't reach it: they are what is read.)
      await s.sql.run("UPDATE ranked_1v1_games SET kept = NULL");
      expect((await duelVerdict(s.sql, s.ann.id, now))!.level).not.toBe("review");
    });

    it("thirty games within the days their moves are kept: nothing is cleared, and the verdict is the same to the digit", async () => {
      const s = await setup();
      const every = Math.floor(((RANKED_1V1.gamesKeepDays - 1) * DAY) / games);
      for (let k = 0; k < games; k++) await partGame(s, k, T0 + k * every, k % 4 ? 0 : 1);
      const now = T0 + games * every;
      const before = await duelVerdict(s.sql, s.ann.id, now);
      expect(before!.signals.slow!.older).toBe(games - FAIRPLAY.duel.windowGames);
      await purgeDuelGames(s.sql, now);
      expect(await duelVerdict(s.sql, s.ann.id, now)).toEqual(before);
      expect((await s.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE kept IS NOT NULL OR moves = ''"))!.n).toBe(0);
    });

    it("the summary holds each side's weights alone; it goes after `slow.days`", async () => {
      const s = await setup();
      const id = await partGame(s, 0, T0, 1);
      const due = T0 + RANKED_1V1.gamesKeepDays * DAY + 1;
      await purgeDuelGames(s.sql, due);
      expect(await row(s.sql, id)).toMatchObject({ checked: null, judged: null });
      const k = JSON.parse((await kept(s.sql, id))!) as Record<string, Record<string, number[][]>>;
      expect(Object.keys(k).sort()).toEqual(["b", "w"]);
      for (const side of Object.values(k)) {
        expect(Object.keys(side)).toEqual(["a"]);
        expect(side.a!.flat().every((x) => typeof x === "number")).toBe(true);
      }
      await purgeDuelGames(s.sql, T0 + days * DAY - 1);
      expect(await kept(s.sql, id)).not.toBeNull();
      await purgeDuelGames(s.sql, T0 + days * DAY);
      expect(await kept(s.sql, id)).toBeNull();
      // (Each run reads only the rows that still have one.)
      const plan = (await s.sql.all<{ detail: string }>("EXPLAIN QUERY PLAN UPDATE ranked_1v1_games SET kept = NULL WHERE kept IS NOT NULL AND ended_at <= 1")).map((r) => r.detail).join(" | ");
      expect(plan).toMatch(/ranked_1v1_games_kept/);
    });

    it("nothing is kept of a game never checked, one from before a person's decision, or one cleared after `slow.days`; a row that can't be read is cleared all the same", async () => {
      const s = await setup();
      const due = T0 + RANKED_1V1.gamesKeepDays * DAY + DAY;
      const unchecked = await s.play(line(1), T0);
      const decided = await partGame(s, 1, T0 + MIN, 0);
      const broken = await partGame(s, 2, T0 + 2 * MIN, 0);
      await s.sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at, decided_at, decided_by) VALUES (?1, 'cleared', 'x', ?2, ?2, ?3, 'admin:x')", s.ann.id, T0, T0 + 5 * MIN);
      await s.sql.run("UPDATE ranked_1v1_games SET checked = ? WHERE id = ?", JSON.stringify({ b: { done: true, at: T0, m: { length: 1 } } }), broken);
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      await purgeDuelGames(s.sql, due);
      expect(errors.mock.calls.map((c) => String(c[0]))).toEqual([expect.stringContaining(broken)]);
      errors.mockRestore();
      const moves = await s.sql.all<{ moves: string }>("SELECT moves FROM ranked_1v1_games");
      expect(moves.every((m) => m.moves === "")).toBe(true);
      expect(await kept(s.sql, unchecked)).toBeNull();
      expect(Object.keys(JSON.parse((await kept(s.sql, decided))!))).toEqual(["b"]);
      expect(await kept(s.sql, broken)).toBeNull();
      const late = await partGame(s, 3, due, 0);
      await purgeDuelGames(s.sql, due + days * DAY);
      expect(await row(s.sql, late)).toMatchObject({ checked: null });
      expect(await kept(s.sql, late)).toBeNull();
    });

    it("more games due than one round clears: the rest go in the same run's next rounds", async () => {
      const g = RANKED_1V1.gamesClear as { atOnce: number; rounds: number };
      const was = { ...g };
      Object.assign(g, { atOnce: 2, rounds: 2 });
      try {
        const s = await setup();
        for (let k = 0; k < 5; k++) await partGame(s, k, T0 + k * 10 * MIN, 0);
        const left = async () => (await s.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE moves != ''"))!.n;
        const due = T0 + (RANKED_1V1.gamesKeepDays + 1) * DAY;
        await purgeDuelGames(s.sql, due);
        expect(await left()).toBe(1);
        await purgeDuelGames(s.sql, due);
        expect(await left()).toBe(0);
        expect((await s.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE kept IS NOT NULL"))!.n).toBe(5);
      } finally {
        Object.assign(g, was);
      }
    });

    it("a deleted account's side of it goes: at once in a cleared game, as it's cleared in one still whole; the opponent's stays", async () => {
      const s = await setup();
      const old = await partGame(s, 0, T0, 0);
      const recent = await partGame(s, 1, T0 + 5 * DAY, 0);
      await purgeDuelGames(s.sql, T0 + RANKED_1V1.gamesKeepDays * DAY + 1);
      const both = JSON.parse((await kept(s.sql, old))!);
      await deleteAccount(s.sql, s.ann, T0 + 31 * DAY);
      expect(JSON.parse((await kept(s.sql, old))!)).toEqual({ b: both.b });
      expect(await kept(s.sql, recent)).toBeNull();
      await purgeDuelGames(s.sql, T0 + 36 * DAY);
      expect(Object.keys(JSON.parse((await kept(s.sql, recent))!))).toEqual(["b"]);
    });

    it("a deleted account that played Black: its side goes the same way, and White's stays", async () => {
      const s = await setup();
      const old = await partGame(s, 0, T0, 0);
      const recent = await partGame(s, 1, T0 + 5 * DAY, 0);
      await purgeDuelGames(s.sql, T0 + RANKED_1V1.gamesKeepDays * DAY + 1);
      const both = JSON.parse((await kept(s.sql, old))!);
      expect(Object.keys(both).sort()).toEqual(["b", "w"]);
      await deleteAccount(s.sql, s.bob, T0 + 31 * DAY);
      expect(JSON.parse((await kept(s.sql, old))!)).toEqual({ w: both.w });
      await purgeDuelGames(s.sql, T0 + 36 * DAY);
      expect(Object.keys(JSON.parse((await kept(s.sql, recent))!))).toEqual(["w"]);
    });

    it("a case opened as a run is clearing: that player's games stay whole", async () => {
      const s = await setup();
      const id = await partGame(s, 0, T0, 0);
      const due = T0 + RANKED_1V1.gamesKeepDays * DAY + 1;
      const whole = await row(s.sql, id);
      let opened = 0;
      const opening = after(s.sql, "all", /FROM ranked_1v1_games WHERE moves != ''/, async () => {
        opened++;
        await setCase(s.sql, s.ann.id, "watch", "detection", "1 v 1: x", due, null, "1v1");
      });
      await purgeDuelGames(opening, due);
      expect(opened).toBe(1);
      // (Whole but for its place in the deep check's queue: the case moved Ann's waiting side up to tier 1.)
      const checks = JSON.parse(whole!.checked!);
      expect(checks.w.t).toBe(2);
      checks.w.t = 1;
      const now = await row(s.sql, id);
      expect({ ...now, checked: JSON.parse(now!.checked!) }).toEqual({ ...whole, checked: checks, server_wait: 2 });
      expect(await kept(s.sql, id)).toBeNull();
      // (With no case it's cleared, its summary kept.)
      await s.sql.run("DELETE FROM fairplay_cases");
      await purgeDuelGames(s.sql, due);
      expect(await row(s.sql, id)).toMatchObject({ checked: null });
      expect(await kept(s.sql, id)).not.toBeNull();
    });

    it("late numbers for a game cleared since it was read leave it cleared, with its summary", async () => {
      const s = await setup();
      const id = await partGame(s, 0, T0, 0);
      const { moves } = (await s.sql.first<{ moves: string }>("SELECT moves FROM ranked_1v1_games WHERE id = ?", id))!;
      // (Settled with White's last three counted plies scored by nobody.)
      const checks = JSON.parse((await row(s.sql, id))!.checked!);
      checks.w.m = checks.w.m.slice(0, -3);
      checks.w.n.missing = 3;
      await s.sql.run("UPDATE ranked_1v1_games SET checked = ? WHERE id = ?", JSON.stringify(checks), id);
      const due = T0 + RANKED_1V1.gamesKeepDays * DAY + 1;
      let summary: string | null = null;
      const clearing = after(s.sql, "first", /FROM ranked_1v1_games g LEFT JOIN users/, async () => {
        await purgeDuelGames(s.sql, due);
        summary = await kept(s.sql, id);
      });
      expect(await residentJudging(clearing, { game: id, reports: reports(moves.split(" "), { w: human, b: human }), version: { engine: "x" } }, due)).toMatchObject({ ok: true });
      expect(summary).not.toBeNull();
      expect(await kept(s.sql, id)).toBe(summary);
      expect(await s.sql.first("SELECT checked, moves, human_wait, server_wait FROM ranked_1v1_games WHERE id = ?", id)).toEqual({ checked: null, moves: "", human_wait: 0, server_wait: 0 });
    });

    it("Download my data leaves it out, as fair play's check it is made from", async () => {
      const s = await setup();
      await partGame(s, 0, T0, 0);
      await purgeDuelGames(s.sql, T0 + RANKED_1V1.gamesKeepDays * DAY + 1);
      const data = (await accountDownload(s.sql, s.ann, T0 + 31 * DAY)) as { ranked1v1: { games: Record<string, unknown>[] } };
      expect(data.ranked1v1.games).toHaveLength(1);
      expect(Object.keys(data.ranked1v1.games[0]!)).not.toContain("kept");
      expect(Object.keys(data.ranked1v1.games[0]!)).not.toContain("checked");
    });

    it("a database from before it gets the column by itself, its games kept and cleared as any", async () => {
      const s = await setup();
      const id = await partGame(s, 0, T0, 0);
      await s.sql.run("DROP INDEX ranked_1v1_games_kept");
      await s.sql.run("ALTER TABLE ranked_1v1_games DROP COLUMN kept");
      await s.sql.run("UPDATE meta SET value = 'before' WHERE key = 'schema'");
      await ensureSchema(s.sql, {});
      expect(await kept(s.sql, id)).toBeNull();
      await purgeDuelGames(s.sql, T0 + RANKED_1V1.gamesKeepDays * DAY + 1);
      expect(await kept(s.sql, id)).not.toBeNull();
    });
  });
});

describe("the deep check on our residents' host (Dec 1, simplified; the #1126 review's S4, S5)", () => {
  it("a reviewed player's new game waits at tier 0; the list names its counted plies with the judge's best; the read is kept beside the devices'", async () => {
    const s = await setup();
    await agreed(s, line(100), T0);
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 2 * MIN);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    const moves = line(101);
    const id = await agreed(s, moves, T0 + 10 * MIN);
    expect(await side(s.sql, id, "w")).toMatchObject({ t: 0, want: "the player is in the pool" });
    expect((await row(s.sql, id))!.server_wait).toBe(1);
    const { sides } = await residentsDeepList(s.sql, 20, T0 + 12 * MIN);
    const ask = sides.find((x) => x.game === id && x.side === "w")!;
    expect(ask).toMatchObject({ moves, level: (await side(s.sql, id, "w")).L });
    for (const p of ask.plies) {
      expect(p.ply % 2).toBe(0);
      expect(p.best).toBe(moves[p.ply]);
    }
    // (Another level: refused, the side moved on. No score that holds together: refused.)
    expect(await residentDeep(s.sql, { game: id, side: "w", level: ask.level + 1, scores: {} }, T0 + 13 * MIN)).toMatchObject({ ok: false, status: 409 });
    expect(await residentDeep(s.sql, { game: id, side: "w", level: ask.level, scores: { [ask.plies[0]!.ply]: [["zz", 2]] } }, T0 + 13 * MIN)).toMatchObject({ ok: false, status: 400 });
    await deep(s.sql, () => engine, RARE, T0 + 13 * MIN);
    const w = await side(s.sql, id, "w");
    expect(w.dm).toHaveLength(ask.plies.length);
    expect(w.dh).toMatchObject({ L: ask.level });
    expect(w.want).toBeUndefined();
    expect((await row(s.sql, id))!.server_wait).toBe(0);
    const d = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 14 * MIN }))!;
    const g = d.duels.find((x) => x.id === id)!;
    expect(g.deep!.moves).toHaveLength(ask.plies.length);
    expect(g.deep!.human).toMatchObject({ level: ask.level, priced: ask.plies.length });
    expect(d.duel!.signals.deep).toBeGreaterThan(0);
  });

  it("within Maia's range, a game it reads as a person's replaces the devices' read: their review falls back (the #1127 review's S2)", async () => {
    const s = await setup();
    await agreed(s, line(110), T0);
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 2 * MIN);
    expect((await duelRelevel(s.sql, s.ann.id, T0 + 2 * MIN + 1))!.verdict).toMatchObject({ level: "review", signals: { read: "devices", deep: 0 } });
    await checkDuelGames(s.sql, s.ann.id);
    await deep(s.sql, human, PLAIN, T0 + 3 * MIN);
    const v = (await duelRelevel(s.sql, s.ann.id, T0 + 4 * MIN))!.verdict;
    expect(v).toMatchObject({ level: "none", signals: { read: "deep", deep: 1 } });
  });

  it("an account linked to a pooled one (Fable 1.4, at watch): its every game waits at tier 0, a quiet one too; a new account's at tier 2", async () => {
    const s = await setup();
    // (A link lives only while the account it names is pooled: the #1169 review's M3.)
    const pat = (await createGuest(s.sql, T0 - 30 * MIN, "Pat")).user;
    await setCase(s.sql, pat.id, "pool", "detection", "level ban: one match", T0 - 20 * MIN, null, "crowd");
    await setCase(s.sql, s.ann.id, "watch", "evasion", `${LINKED} ${pat.id}: made after it was pooled, on a device it played from`, T0 - MIN);
    const id = await agreed(s, line(102), T0, { w: human, b: human });
    expect(await side(s.sql, id, "w")).toMatchObject({ t: 0, want: "the player is linked to a pooled account" });
    expect(await side(s.sql, id, "b")).toMatchObject({ t: 2, want: "a new or fast-rising account" });
    expect((await row(s.sql, id))!.server_wait).toBe(1);
  });

  it("a watch by the room record alone asks for no deep check in 1 v 1; one by anything else does", async () => {
    const s = await setup();
    await s.sql.run("UPDATE ranked_1v1 SET games = 200");
    await setCase(s.sql, s.ann.id, "watch", "detection", "the room record: 108 moves of 12 matches read 9 on an engine's best move, 9 with its 2nd and 3rd", T0);
    const quiet = await agreed(s, line(103), T0 + MIN, { w: human, b: human });
    expect((await side(s.sql, quiet, "w")).want).not.toBe("the player is at watch");
    await raiseCase(s.sql, s.ann.id, "watch", "judges", "judge strikes in match X:1: a failed audit", T0 + 2 * MIN);
    const asked = await agreed(s, line(104), T0 + 10 * MIN, { w: human, b: human });
    expect((await side(s.sql, asked, "w")).want).toBe("the player is at watch");
  });

  for (const before of [false, true])
    it(`1 v 1 reaching watch is written on the case ${before ? "already at watch by the room record alone" : "with none open"}`, async () => {
      const s = await setup();
      await s.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 2450, 60, 40, 20, 20, 0, ?)", s.ann.id, T0 - MIN);
      if (before) await setCase(s.sql, s.ann.id, "watch", "detection", "the room record: 108 moves of 12 matches read 9 on an engine's best move, 9 with its 2nd and 3rd", T0 - MIN);
      await agreed(s, line(140), T0);
      await price(s.sql, { w: [0.4, 0.3], b: PLAIN }, T0 + 2 * MIN);
      const r = (await duelRelevel(s.sql, s.ann.id, T0 + 3 * MIN))!;
      await duelRelevel(s.sql, s.ann.id, T0 + 4 * MIN);
      const log = await s.sql.all<{ action: string; reason: string }>("SELECT action, reason FROM fairplay_log WHERE user_id = ? ORDER BY id", s.ann.id);
      expect(r.verdict.level).toBe("watch");
      expect(await roomOnly(s.sql, s.ann.id, T0 + 5 * MIN)).toBe(false);
      expect(log.filter((l) => !l.reason.startsWith("the room record")).length).toBe(1);
    });

  it("a side it can't read is marked and waits behind its tier; after failTries it stops waiting", async () => {
    const s = await setup();
    const id = await agreed(s, line(120), T0);
    await checkDuelGames(s.sql, s.ann.id);
    const level = (await side(s.sql, id, "w")).L;
    for (let k = 1; k <= FAIRPLAY.duel.deep.failTries; k++) {
      expect(await residentDeep(s.sql, { game: id, side: "w", level, failed: true }, T0 + k * MIN)).toEqual({ ok: true, done: false });
      expect(await side(s.sql, id, "w")).toMatchObject({ f: k, fl: T0 + k * MIN });
    }
    expect((await side(s.sql, id, "w")).want).toBeUndefined();
  });

  it("the Weekly Cup's prize hold: a side the deep check gave up on counts as unread, never as read (the Weekly Cup review's S1)", async () => {
    const s = await setup();
    const id = await agreed(s, line(121), T0);
    await checkDuelGames(s.sql, s.ann.id);
    const level = (await side(s.sql, id, "w")).L;
    for (let k = 1; k <= FAIRPLAY.duel.deep.failTries; k++) await residentDeep(s.sql, { game: id, side: "w", level, failed: true }, T0 + k * MIN);
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toEqual({ unread: 1 });
  });

  it("the Weekly Cup's prize hold: a game that settles after the first look is still asked for, and never counts as read before it is", async () => {
    const s = await setup();
    // (An established player's ordinary game: the deep check never reads it by itself.)
    await s.sql.run("UPDATE ranked_1v1 SET games = 200, rd = 50");
    await s.sql.run("INSERT OR IGNORE INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 1500, 50, 200, 0, 0, 0, 500), (?, 1500, 50, 200, 0, 0, 0, 500)", s.ann.id, s.bob.id);
    const moves = line(122);
    const id = await s.play(moves, T0);
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toBe("waiting");
    const r = reports(moves, { w: human, b: human });
    await post(s.sql, s.ann, id, r, T0 + MIN);
    await post(s.sql, s.bob, id, r, T0 + MIN);
    expect(await side(s.sql, id, "w")).toMatchObject({ done: true });
    expect((await side(s.sql, id, "w")).want ?? null).toBeNull();
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toBe("waiting");
    expect(await side(s.sql, id, "w")).toMatchObject({ want: "a Weekly Cup prize", t: 0 });
    await deep(s.sql, () => engine, PLAIN, T0 + 5 * MIN, "w");
    expect((await side(s.sql, id, "w")).dm).toBeDefined();
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toBe("read");
    // (A request that ended with nothing to read: read, never asked for again.)
    await s.sql.run("UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.w.dm') WHERE id = ?", id);
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toBe("read");
  });

  it("the Weekly Cup's prize hold: a winner at watch by the room record alone still has their Cup games deep-checked", async () => {
    const s = await setup();
    await s.sql.run("UPDATE ranked_1v1 SET games = 200, rd = 50");
    await setCase(s.sql, s.ann.id, "watch", "detection", "the room record: 108 moves of 12 matches read 9 on an engine's best move, 9 with its 2nd and 3rd", T0 - MIN);
    const id = await agreed(s, line(123), T0, { w: human, b: human });
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toBe("waiting");
    expect(await roomOnly(s.sql, s.ann.id, T0 + 4 * MIN)).toBe(true);
    expect((await residentsDeepList(s.sql, 20, T0 + 4 * MIN)).sides.some((x) => x.game === id && x.side === "w")).toBe(true);
    await deep(s.sql, human, PLAIN, T0 + 5 * MIN, "w");
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toBe("read");
  });

  it("a winner's Cup games read alone, for the sign-off card: engine play over the bar, an honest player unmarked, a game not read yet said so", async () => {
    const s = await setup();
    const ids: string[] = [];
    for (let k = 0; k < 4; k++) ids.push(await agreed(s, line(125 + k), T0 + k * 10 * MIN));
    // (Before the moves are priced nothing is weighed, and the card says so rather than showing zeros.)
    expect(await cupReading(s.sql, ids, s.ann.id)).toMatchObject({ read: 4, moves: 0, mark: null });
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 45 * MIN);
    const before = await s.sql.all("SELECT * FROM fairplay_cases");
    const ann = await cupReading(s.sql, [...ids, "gone"], s.ann.id);
    expect(ann).toMatchObject({ read: 4, played: 5, mark: "over" });
    const all = ann.reads.find((r) => r.what === "all their games")!;
    expect(all).toMatchObject({ bar: FAIRPLAY.duel.levels.review, honest: WEEKLY_CUP.honest.run });
    expect(all.evidence).toBeGreaterThan(all.bar);
    // (The two-game rule's line is there when it's over its bar, and only then.)
    const row = ann.reads.find((r) => r.what === "an engine's moves, games in a row")!;
    expect(row.evidence).toBeGreaterThanOrEqual(row.bar);
    const bob = await cupReading(s.sql, ids, s.bob.id);
    expect(bob.moves).toBeGreaterThan(0);
    expect(bob).toMatchObject({ read: 4, played: 4, mark: null });
    for (const r of bob.reads) expect(r.evidence).toBeLessThanOrEqual(r.honest);
    expect(bob.reads.some((r) => r.what === "an engine's moves, games in a row")).toBe(false);
    expect(await cupReading(s.sql, ["gone"], s.ann.id)).toMatchObject({ read: 0, played: 1, mark: null });
    expect(await s.sql.all("SELECT * FROM fairplay_cases")).toEqual(before);
  });

  it("the case page's press sends the player's games at tier 0, the newest first in the list, and says who asked", async () => {
    const s = await setup();
    const a = await agreed(s, line(130), T0);
    const b = await agreed(s, line(131), T0 + 10 * MIN);
    expect(await checkDuelGames(s.sql, s.ann.id)).toEqual({ games: 2 });
    const order = (await residentsDeepList(s.sql, 20, T0 + 21 * MIN)).sides.filter((x) => x.side === "w").map((x) => x.game);
    expect(order).toEqual([b, a]);
    expect((await side(s.sql, a, "w")).want).toBe("a person asked for it");
  });

  it("S5 (the #1127 review): a tier 2 or 3 wait ends waitDays after its game; asked-for and watched players' waits stay", async () => {
    const s = await setup();
    const cat = (await createGuest(s.sql, T0, "Cat")).user;
    const dan = (await createGuest(s.sql, T0, "Dan")).user;
    const a = await agreed(s, line(140), T0);
    const id = await s.play(line(141), T0, { w: cat.id, b: dan.id });
    const r = reports(line(141), { w: () => engine, b: human });
    await post(s.sql, cat, id, r, T0 + MIN);
    await post(s.sql, dan, id, r, T0 + MIN);
    // (New accounts: every side waits at tier 2; the press puts Cat's at tier 0.)
    expect((await side(s.sql, a, "w")).t).toBe(2);
    await checkDuelGames(s.sql, cat.id);
    expect((await side(s.sql, id, "w")).t).toBe(0);
    const days = FAIRPLAY.duel.deep.waitDays * 86_400_000;
    await duelRun(s.sql, T0 + days - MIN);
    expect((await side(s.sql, a, "w")).want).toBeDefined();
    await duelRun(s.sql, T0 + days + MIN);
    for (const c of ["w", "b"] as const) expect((await side(s.sql, a, c)).want).toBeUndefined();
    expect((await row(s.sql, a))!.server_wait).toBe(0);
    expect((await side(s.sql, id, "w")).want).toBe("a person asked for it");
    expect((await side(s.sql, id, "b")).want).toBeUndefined();
    expect((await row(s.sql, id))!.server_wait).toBe(1);
  });

  it("D2 (the #1127 delta review): the games of a player at watch or review keep waiting past waitDays; a reported player's inside Maia's range end as anyone's (Dec 31)", async () => {
    const s = await setup();
    const cat = (await createGuest(s.sql, T0, "Cat")).user;
    const dan = (await createGuest(s.sql, T0, "Dan")).user;
    const a = await agreed(s, line(150), T0, { w: human, b: human });
    // (Bob, a guest, reports Ann two hours after the game settled: no place, so her side's wait is as it was.)
    expect((await side(s.sql, a, "w")).t).toBe(2);
    expect(await reportPlayer(s.sql, s.bob, s.ann.id, "Cheating", a.slice(0, 5), T0 + 2 * 60 * MIN)).toMatchObject({ ok: true });
    expect([(await side(s.sql, a, "w")).t, (await side(s.sql, a, "b")).t, (await row(s.sql, a))!.server_wait]).toEqual([2, 2, 3]);
    // (A person puts Cat at watch after her game settled.)
    const id = await s.play(line(151), T0, { w: cat.id, b: dan.id });
    const r = reports(line(151), { w: human, b: human });
    await post(s.sql, cat, id, r, T0 + MIN);
    await post(s.sql, dan, id, r, T0 + MIN);
    expect(await decide(s.sql, cat.id, "watch", "admin", "a person's look", T0 + 3 * 60 * MIN)).toMatchObject({ ok: true });
    expect([(await side(s.sql, id, "w")).t, (await side(s.sql, id, "b")).t, (await row(s.sql, id))!.server_wait]).toEqual([1, 2, 2]);
    await duelRun(s.sql, T0 + FAIRPLAY.duel.deep.waitDays * 86_400_000 + MIN);
    expect((await side(s.sql, a, "w")).want).toBeUndefined();
    expect((await side(s.sql, id, "w")).want).toBeDefined();
    expect((await residentsDeepList(s.sql, 20, T0 + FAIRPLAY.duel.deep.waitDays * 86_400_000 + 2 * MIN)).sides.map((x) => `${x.game}:${x.side}`)).toEqual(expect.arrayContaining([`${id}:w`]));
  });

  describe("a queue longer than the list looks through (Dec 31)", () => {
    /** Copies of a settled game, both sides waiting at `t`, each a minute newer than the last. */
    async function flood(sql: Sql, id: string, prefix: string, from: number, t: number, w: string, b: string, n = DEEP_SCAN + 1) {
      const src = (await sql.first<Record<string, unknown>>("SELECT * FROM ranked_1v1_games WHERE id = ?", id))!;
      const checked = JSON.parse(src.checked as string);
      for (const c of ["w", "b"]) checked[c] = { ...checked[c], want: "x", t };
      for (let i = 0; i < n; i++) {
        const r = { ...src, id: `${prefix}${String(i).padStart(3, "0")}-1`, ended_at: from + i * MIN, checked: JSON.stringify(checked), server_wait: t + 1, white_id: w, black_id: b };
        await sql.run(`INSERT INTO ranked_1v1_games (${Object.keys(r).join(", ")}) VALUES (${Object.keys(r).map(() => "?").join(", ")})`, ...(Object.values(r) as never[]));
      }
    }
    const world = async () => {
      const s = await setup();
      const cat = (await createGuest(s.sql, T0, "Cat")).user;
      const dan = (await createGuest(s.sql, T0, "Dan")).user;
      const a = await agreed(s, line(150), T0, { w: human, b: human });
      await flood(s.sql, a, "BB", T0 + MIN, 2, cat.id, dan.id);
      return { ...s, a, cat, dan };
    };
    const listed = async (sql: Sql, now: number) => (await residentsDeepList(sql, 20, now)).sides.map((x) => `${x.game}:${x.side}`);

    for (const how of ["reported", "watch", "review", "pool"] as const)
      it(`a game waiting behind them is read once its player is ${how === "reported" ? how : `in ${how}`}, and its wait never ends unread`, async () => {
        const s = await world();
        const now = T0 + 200 * MIN;
        expect(await listed(s.sql, now)).not.toContain(`${s.a}:w`);
        if (how === "reported") {
          // (A report's place: a signed-in opponent's, on a side past Maia's range.)
          await s.sql.run("UPDATE ranked_1v1_games SET checked = json_set(checked, '$.w.hi', 1) WHERE id = ?", s.a);
          const bob = await signInWithIdentity(s.sql, s.bob, "email", "bob@example.com", {}, T0);
          expect(await reportPlayer(s.sql, bob, s.ann.id, "Cheating", s.a.slice(0, 5), now)).toMatchObject({ ok: true });
          expect(await caseOf(s.sql, s.ann.id)).toBeNull();
        } else expect(await setCase(s.sql, s.ann.id, how, how === "pool" ? "detection" : "admin:a", "a look", now)).toBe("set");
        expect(await listed(s.sql, now)).toContain(`${s.a}:w`);
        for (let d = 1; d <= FAIRPLAY.duel.deep.waitDays + 1; d++) {
          await flood(s.sql, s.a, `D${d}`, T0 + d * 1440 * MIN, 2, s.cat.id, s.dan.id);
          await endStaleWaits(s.sql, T0 + d * 1440 * MIN + 200 * MIN);
        }
        expect(await listed(s.sql, T0 + (FAIRPLAY.duel.deep.waitDays + 1) * 1440 * MIN + 201 * MIN)).toContain(`${s.a}:w`);
      }, 60_000);

    it("a case from before that rule: the list looks through the newest DEEP_SCAN of the tier alone, and the clean-up moves the game up", async () => {
      const s = await world();
      await s.sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'watch', 'x', ?, ?)", s.ann.id, T0, T0);
      // (The bound itself: with the whole tier read again, as before, this game would be listed.)
      expect(await listed(s.sql, T0 + 200 * MIN)).not.toContain(`${s.a}:w`);
      const later = T0 + FAIRPLAY.duel.deep.waitDays * 1440 * MIN + 200 * MIN;
      await endStaleWaits(s.sql, later);
      expect([(await side(s.sql, s.a, "w")).t, (await side(s.sql, s.a, "b")).want]).toEqual([1, undefined]);
      expect(await listed(s.sql, later)).toEqual([`${s.a}:w`]);
    }, 60_000);

    it("a watch by the room record alone moves no waiting game up and keeps none waiting; a watch by anything else on that case does both", async () => {
      const room = "the room record: 108 moves of 12 matches read 9 on an engine's best move, 9 with its 2nd and 3rd";
      const s = await world();
      await setCase(s.sql, s.ann.id, "watch", "detection", room, T0);
      expect((await side(s.sql, s.a, "w")).t).toBe(2);
      expect(await listed(s.sql, T0 + 200 * MIN)).not.toContain(`${s.a}:w`);
      const later = T0 + FAIRPLAY.duel.deep.waitDays * 1440 * MIN + 200 * MIN;
      await endStaleWaits(s.sql, later);
      expect((await side(s.sql, s.a, "w")).want).toBeUndefined();
      const t = await world();
      await setCase(t.sql, t.ann.id, "watch", "detection", room, T0);
      await raiseCase(t.sql, t.ann.id, "watch", "judges", "judge strikes in match X:1: a failed audit", T0 + MIN);
      expect((await side(t.sql, t.a, "w")).t).toBe(1);
      await endStaleWaits(t.sql, later);
      expect(await listed(t.sql, later)).toEqual([`${t.a}:w`]);
    }, 60_000);
  });

  describe("the two-game rule (Jan 1, 2027)", () => {
    /** An engine user a person could nearly be: too little for any other check, enough over two games. */
    const LIKE = [0.85, 0.1] as const;
    const noticed = (sql: Sql, id: string) => sql.first("SELECT 1 AS y FROM fairplay_duel_noticed WHERE user_id = ?", id);

    it("noticed after the first game, in the silent pool after the second, and the digest counts them", async () => {
      const s = await setup();
      const pricing = async (now: number) => {
        for (const x of (await residentsHumanList(s.sql, 20)).sides) await residentHuman(s.sql, { game: x.game, side: x.side, level: x.level, prices: Object.fromEntries(x.plies.map((p) => [p.ply, x.side === "w" ? [LIKE[0], LIKE[1], 0.2] : [0.5, 0.3, 0.5]])) }, now);
      };
      await agreed(s, line(10), T0);
      await pricing(T0 + 2 * MIN);
      expect(await caseOf(s.sql, s.ann.id)).toBeNull();
      expect(await noticed(s.sql, s.ann.id)).toBeTruthy();
      expect(await noticed(s.sql, s.bob.id)).toBeNull();
      await agreed(s, line(11), T0 + 10 * MIN);
      await pricing(T0 + 12 * MIN);
      expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
      const pooled = await s.sql.first<{ reason: string }>("SELECT reason FROM fairplay_log WHERE user_id = ? AND action = 'pool'", s.ann.id);
      expect(pooled?.reason).toMatch(/^1 v 1: an engine's moves over 2 games in a row/);
      expect(await duelDigestLine(s.sql, T0 + 20 * MIN)).toContain("to the silent pool: in the last day 1 by two games and 0 by three to six, in all 1 and 0.");
      expect(await duelDigestLine(s.sql, T0 + 3 * 1440 * MIN)).toContain("in the last day 0 by two games and 0 by three to six, in all 1 and 0.");
      // (A longer run's reason, as the rule writes it, counts on its own.)
      await s.sql.run("UPDATE fairplay_log SET reason = replace(reason, 'over 2 games in a row', 'over 4 games in a row') WHERE user_id = ? AND action = 'pool'", s.ann.id);
      expect(await duelDigestLine(s.sql, T0 + 20 * MIN)).toContain("in the last day 0 by two games and 1 by three to six, in all 0 and 1.");
    });

    /** Our program pricing what waits: White's moves as an engine user's, Black's as a person's; only `only`, if given. */
    const priceLike = async (sql: Sql, now: number, only?: string) => {
      for (const x of (await residentsHumanList(sql, 20)).sides.filter((y) => !only || y.game === only))
        await residentHuman(sql, { game: x.game, side: x.side, level: x.level, prices: Object.fromEntries(x.plies.map((p) => [p.ply, x.side === "w" ? [LIKE[0], LIKE[1], 0.2] : [0.5, 0.3, 0.5]])) }, now);
    };

    it("a game still waiting breaks the row: games 1 and 3 alone never pool; with game 2 read and an engine's too, they do", async () => {
      for (const how of ["not settled", "not priced"]) {
        const s = await setup();
        await agreed(s, line(10), T0);
        await priceLike(s.sql, T0 + 2 * MIN);
        const two = how === "not settled" ? await s.play(line(11), T0 + 10 * MIN) : await agreed(s, line(11), T0 + 10 * MIN);
        const three = await agreed(s, line(12), T0 + 20 * MIN);
        await priceLike(s.sql, T0 + 22 * MIN, three);
        const v = (await duelRelevel(s.sql, s.ann.id, T0 + 23 * MIN))!.verdict;
        expect(v.signals.odds, how).toMatchObject({ cross: false, noticed: true });
        expect(await caseOf(s.sql, s.ann.id), how).toBeNull();
        expect((await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 23 * MIN }))!.duel!.signals.odds.cross, `${how}: the case page`).toBe(false);
        if (how === "not settled") {
          const r = reports(line(11), { w: () => engine, b: human });
          for (const u of [s.ann, s.bob]) await post(s.sql, u, two, r, T0 + 24 * MIN);
        }
        await priceLike(s.sql, T0 + 25 * MIN);
        expect((await caseOf(s.sql, s.ann.id))?.status, how).toBe("pool");
      }
    });

    describe("our program's later scores of a settled game (docs/decisions/2027-01-01-duel-rescore.md)", () => {
      const ENGINE: Who = { w: () => engine, b: human };
      const PERSON: Who = { w: human, b: human };
      /** Our program scoring what it's asked for until nothing is left: `who` says what it finds. */
      const rescore = async (s: Awaited<ReturnType<typeof setup>>, id: string, who: Who, now: number) => {
        await program(s.sql, {}, who, now);
        expect((await row(s.sql, id))!.judged).toBeNull();
      };

      it("a notice goes once ours show a person's moves, and stays until they're priced; ours showing an engine's put one there", async () => {
        const s = await setup();
        const id = await agreed(s, line(10), T0);
        await priceLike(s.sql, T0 + 2 * MIN);
        expect(await noticed(s.sql, s.ann.id)).toBeTruthy();
        await rescore(s, id, PERSON, T0 + 3 * MIN);
        expect((await side(s.sql, id, "w")).x.own).toBeGreaterThan(0);
        // (Anything else that works the level out meanwhile keeps it.)
        await duelRelevel(s.sql, s.ann.id, T0 + 3 * MIN);
        expect(await noticed(s.sql, s.ann.id)).toBeTruthy();
        await priceLike(s.sql, T0 + 4 * MIN);
        expect(await noticed(s.sql, s.ann.id)).toBeNull();

        const t = await setup();
        const other = await agreed(t, line(10), T0, PERSON);
        await priceLike(t.sql, T0 + 2 * MIN);
        expect(await noticed(t.sql, t.ann.id)).toBeNull();
        await rescore(t, other, ENGINE, T0 + 3 * MIN);
        await priceLike(t.sql, T0 + 4 * MIN);
        expect(await noticed(t.sql, t.ann.id)).toBeTruthy();
        // (It counts toward the next decision: the second game moves them.)
        await agreed(t, line(11), T0 + 10 * MIN);
        await priceLike(t.sql, T0 + 12 * MIN);
        expect((await caseOf(t.sql, t.ann.id))?.status).toBe("pool");
      });

      it("a player already moved stays moved, with their rank as it was: only the normal release lets them out", async () => {
        const s = await setup();
        const games = [await agreed(s, line(10), T0), await agreed(s, line(11), T0 + 10 * MIN)];
        await priceLike(s.sql, T0 + 12 * MIN);
        const was = await caseOf(s.sql, s.ann.id);
        expect(was?.status).toBe("pool");
        const ranks = () => s.sql.all("SELECT * FROM ranked_1v1 ORDER BY user_id");
        const logs = () => s.sql.all("SELECT action FROM fairplay_log WHERE user_id = ? AND action != 'note' ORDER BY id", s.ann.id);
        const before = [await ranks(), await logs()];
        const notes = async () => (await s.sql.all<{ user_id: string; reason: string }>("SELECT user_id, reason FROM fairplay_log WHERE action = 'note' AND reason LIKE '%our own program%' ORDER BY reason")).map((l) => [l.user_id, l.reason.replace(/changed \d+ of/, "changed N of")]);
        expect(await notes()).toEqual([]);
        // (Ours change Bob's moves too.)
        for (const id of games) await rescore(s, id, { w: human, b: () => engine }, T0 + 13 * MIN);
        for (const id of games) expect((await side(s.sql, id, "b")).x.own).toBeGreaterThan(0);
        // (Whoever looks at their case is told, a line a game; nothing on Bob, who isn't moved.)
        expect(await notes()).toEqual(games.map((id) => id.slice(0, 5)).sort().map((g) => [s.ann.id, `1 v 1: our own program's scores changed N of their moves in game ${g}; their games are read on those now`]));
        await priceLike(s.sql, T0 + 14 * MIN);
        expect((await duelRelevel(s.sql, s.ann.id, T0 + 15 * MIN))!.verdict.signals.odds.cross).toBe(false);
        expect(await caseOf(s.sql, s.ann.id)).toEqual(was);
        expect([await ranks(), await logs()]).toEqual(before);
      });

      it("a Weekly Cup game's deep check is asked for, read and remembered the same, whether ours come before or after it", async () => {
        for (const first of ["ours", "deep"]) {
          const s = await setup();
          const id = await agreed(s, line(10), T0);
          await priceLike(s.sql, T0 + 2 * MIN);
          const check = () => eventDeepCheck(s.sql, [id], s.ann.id);
          expect(await check(), first).toBe("waiting");
          if (first === "ours") {
            await rescore(s, id, PERSON, T0 + 3 * MIN);
            expect(await check(), first).toBe("waiting");
          }
          await deep(s.sql, () => engine, PLAIN, T0 + 4 * MIN);
          expect(await check(), first).toBe("read");
          const { dm } = await side(s.sql, id, "w");
          if (first === "deep") await rescore(s, id, PERSON, T0 + 5 * MIN);
          await priceLike(s.sql, T0 + 6 * MIN);
          expect(await check(), first).toBe("read");
          expect(await side(s.sql, id, "w"), first).toMatchObject({ cup: 1, dm });
        }
      });
    });

    it("an app that changes only the ties of its opponent's moves frames nobody: the game goes to our program", async () => {
      const s = await setup();
      // (Every move alike: the honest numbers tie the pick with the rest. Bob's copy puts the others a hair lower, which nothing else shows.)
      const level = () => () => 0.5;
      const nudged = () => (_: string, played: boolean) => (played ? 0.5 : 0.5 - 1e-7);
      for (let k = 0; k < 2; k++) {
        const at = T0 + k * 10 * MIN;
        const moves = line(30 + k);
        const id = await s.play(moves, at);
        await post(s.sql, s.ann, id, reports(moves, { w: level, b: level }), at + MIN);
        await post(s.sql, s.bob, id, reports(moves, { w: nudged, b: level }), at + MIN);
        expect((await row(s.sql, id))!.fair_at).toBeNull();
        await program(s.sql, { [id]: moves }, { w: level, b: level }, at + (FAIRPLAY.duel.settleMinutes + 1) * MIN);
        expect((await side(s.sql, id, "w")).n).toMatchObject({ agreed: 0, missing: 0 });
        expect((await side(s.sql, id, "w")).m.every((m: number[]) => m[7] === 1 || m[11]! > 1)).toBe(true);
      }
      await priceLike(s.sql, T0 + 60 * MIN);
      expect(await caseOf(s.sql, s.ann.id)).toBeNull();
      expect((await duelRelevel(s.sql, s.ann.id, T0 + 61 * MIN))!.verdict.signals.odds.cross).toBe(false);
    });

    it("results from before the case's last decision lift the bar and never add odds; the silent pool's don't count", async () => {
      const s = await setup();
      const old: string[] = [];
      for (let k = 0; k < 8; k++) old.push(await agreed(s, line(40 + k), T0 + k * 10 * MIN));
      await s.sql.run("UPDATE ranked_1v1_games SET pre = ?", JSON.stringify({ w: { r: 1500, rd: 60, g: 20 }, b: { r: 1500, rd: 60, g: 20 } }));
      const now = T0 + 100 * MIN;
      await setCase(s.sql, s.ann.id, "cleared", "admin:a@example.com", "a test", now);
      for (let k = 0; k < 2; k++) await agreed(s, line(10 + k), now + (k + 1) * 10 * MIN);
      await priceLike(s.sql, now + 30 * MIN);
      const run = async () => (await duelVerdict(s.sql, s.ann.id, now + 31 * MIN))!.signals.odds.run!;
      const O = FAIRPLAY.duel.odds;
      expect(await run()).toMatchObject({ games: 2, bar: O.bars[0]! + O.results.most });
      for (const id of old) await s.sql.run("UPDATE ranked_1v1_games SET checked = json_set(checked, '$.w.R', json('[1500,60]')) WHERE id = ?", id);
      expect(await run()).toMatchObject({ games: 2, bar: O.bars[0] });
      // (Nor the games of a player locked there: their side is never checked.)
      await s.sql.run("UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.w.R')");
      expect(await run()).toMatchObject({ bar: O.bars[0]! + O.results.most });
      for (const id of old) await s.sql.run("UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.w') WHERE id = ?", id);
      expect(await run()).toMatchObject({ bar: O.bars[0] });
      // (Against a resident, or another locked player, nothing of the game is checked. A cleared game keeps no moves, and counts.)
      for (const id of old) await s.sql.run("UPDATE ranked_1v1_games SET checked = NULL WHERE id = ?", id);
      expect(await run()).toMatchObject({ bar: O.bars[0] });
      for (const id of old) await s.sql.run("UPDATE ranked_1v1_games SET moves = '' WHERE id = ?", id);
      expect(await run()).toMatchObject({ bar: O.bars[0]! + O.results.most });
    });

    it("a number a device posted before an update, kept with fewer entries, is never called a lie", async () => {
      for (const old of [true, false]) {
        const s = await setup();
        const moves = line(33);
        const id = await s.play(moves, T0);
        await post(s.sql, s.ann, id, reports(moves, { w: () => engine, b: human }), T0 + MIN);
        if (old) {
          const j = JSON.parse((await s.sql.first<{ judged: string }>("SELECT judged FROM ranked_1v1_games WHERE id = ?", id))!.judged);
          for (const k of Object.keys(j.w)) j.w[k] = j.w[k].slice(0, 10);
          await s.sql.run("UPDATE ranked_1v1_games SET judged = ? WHERE id = ?", JSON.stringify(j), id);
        }
        await program(s.sql, { [id]: moves }, { w: human, b: human }, due);
        const lies = [(await side(s.sql, id, "w")).x?.own ?? 0, (await side(s.sql, id, "b")).x?.theirs ?? 0];
        if (old) expect(lies).toEqual([0, 0]);
        else expect(lies[0]).toBeGreaterThan(0);
      }
    });

    describe("the Weekly Cup's card reads the rule as the live check does", () => {
      const O = FAIRPLAY.duel.odds;
      /** Ann's ten games before the Cup, a person's moves, all won or all lost; then her `n` Cup games, an engine's moves, each played with chance `person` by a person. `skip`: one of them left unpriced, or not settled. */
      async function cup(how: "won" | "lost", person: number, n = 2, skip?: number, settled = true) {
        const s = await setup();
        for (let k = 0; k < O.results.games; k++) await agreed(s, line(40 + k), T0 + k * 10 * MIN, { w: human, b: human });
        await price(s.sql, { w: PLAIN, b: PLAIN }, T0 + 100 * MIN);
        const ids: string[] = [];
        for (let k = 0; k < n; k++) ids.push(await (k === skip && !settled ? s.play : (m: string[], at: number) => agreed(s, m, at))(line(10 + k), T0 + (110 + k * 10) * MIN));
        // (Evenly matched in every game, so ten wins are five points past what her rating expects. Only the results differ between the two.)
        await s.sql.run("UPDATE ranked_1v1_games SET result = ? WHERE ended_at < ?", how === "won" ? "1-0" : "0-1", T0 + 105 * MIN);
        await s.sql.run("UPDATE ranked_1v1_games SET pre = ?", JSON.stringify({ w: { r: 1500, rd: 60, g: 20 }, b: { r: 1500, rd: 60, g: 20 } }));
        const now = T0 + 150 * MIN;
        for (const x of (await residentsHumanList(s.sql, 20)).sides.filter((y) => skip === undefined || y.game !== ids[skip]))
          await residentHuman(s.sql, { game: x.game, side: x.side, level: x.level, prices: Object.fromEntries(x.plies.map((p) => [p.ply, x.side === "w" ? [LIKE[0], LIKE[1], person] : [0.5, 0.3, 0.5]])) }, now);
        const live = (await duelVerdict(s.sql, s.ann.id, now))!.signals.odds;
        const card = await cupReading(s.sql, ids, s.ann.id);
        return { live, card, row: card.reads.find((r) => r.what === "an engine's moves, games in a row") };
      }

      it("the same bar for the same player: lifted by ten wins before the Cup, as it was after ten losses", async () => {
        for (const [how, bar] of [["won", O.bars[0]! + O.results.most], ["lost", O.bars[0]!]] as const) {
          const { live, card, row } = await cup(how, 0.1);
          expect(live, how).toMatchObject({ cross: true, run: { games: 2, bar } });
          expect(row, how).toMatchObject({ bar: live.run!.bar, evidence: live.run!.evidence });
          expect(card.mark, how).toBe("over");
        }
      });

      it("never over the bar where the live rule isn't: the same two games, over it after ten losses and under it after ten wins", async () => {
        const lost = await cup("lost", 0.535);
        expect([lost.live.cross, lost.card.mark]).toEqual([true, "over"]);
        const won = await cup("won", 0.535);
        expect(won.live.run!.evidence).toBe(lost.live.run!.evidence);
        expect(won.live.run!.evidence).toBeGreaterThan(O.bars[0]!);
        expect([won.live.cross, won.row, won.card.mark === "over"]).toEqual([false, undefined, false]);
      });

      it("a Cup game not read yet breaks the row on the card too, whether it waits for its prices or hasn't settled", async () => {
        for (const settled of [true, false]) {
          const { live, row } = await cup("lost", 0.2, 3, 1, settled);
          expect([live.cross, row], settled ? "not priced" : "not settled").toEqual([false, undefined]);
        }
        expect((await cup("lost", 0.2, 3)).row).toMatchObject({ bar: O.bars[1] });
      });

      it("a ranked game between two Cup games, a person's moves, breaks the row on the card as it does live (a player paused for missing a round may play one)", async () => {
        const row = async (rankedBetween: boolean) => {
          const s = await setup();
          const ids: string[] = [];
          if (rankedBetween) await agreed(s, line(11), T0 + 10 * MIN, { w: human, b: human });
          await price(s.sql, { w: PLAIN, b: PLAIN }, T0 + 12 * MIN);
          for (const k of [0, 2]) ids.push(await agreed(s, line(10 + k), T0 + k * 10 * MIN));
          // (Over two games' bar together, under three's with a person's game between them.)
          for (const x of (await residentsHumanList(s.sql, 20)).sides)
            await residentHuman(s.sql, { game: x.game, side: x.side, level: x.level, prices: Object.fromEntries(x.plies.map((p) => [p.ply, x.side === "w" ? [LIKE[0], LIKE[1], 0.45] : [0.5, 0.3, 0.5]])) }, T0 + 40 * MIN);
          return { live: (await duelVerdict(s.sql, s.ann.id, T0 + 40 * MIN))!.signals.odds.cross, card: (await cupReading(s.sql, ids, s.ann.id)).reads.some((r) => r.what === "an engine's moves, games in a row") };
        };
        expect(await row(false)).toEqual({ live: true, card: true });
        expect(await row(true)).toEqual({ live: false, card: false });
      });
    });

    it("the note to read their games first goes at a lock and at a ban, and doesn't come back", async () => {
      const s = await setup();
      const note = () => s.sql.run("INSERT INTO fairplay_duel_noticed (user_id, at) VALUES (?, ?)", s.ann.id, T0);
      for (let k = 0; k < 2; k++) await agreed(s, line(10 + k), T0 + k * 10 * MIN);
      await priceLike(s.sql, T0 + 20 * MIN);
      expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
      expect(await noticed(s.sql, s.ann.id)).toBeTruthy();
      expect(await lockPool(s.sql, s.ann.id, T0 + 21 * MIN)).toBe(true);
      expect(await noticed(s.sql, s.ann.id)).toBeNull();
      await duelRelevel(s.sql, s.ann.id, T0 + 22 * MIN);
      expect(await noticed(s.sql, s.ann.id)).toBeNull();
      await note();
      await setCase(s.sql, s.ann.id, "banned", "admin:a@example.com", "a test", T0 + 23 * MIN);
      expect(await noticed(s.sql, s.ann.id)).toBeNull();
    });

    it("the human-move check prices a noticed player's game before older ones", async () => {
      const s = await setup();
      const cat = (await createGuest(s.sql, T0, "Cat")).user;
      const dan = (await createGuest(s.sql, T0, "Dan")).user;
      const moves = line(20);
      const older = await s.play(moves, T0, { w: cat.id, b: dan.id });
      for (const u of [cat, dan]) await post(s.sql, u, older, reports(moves, { w: human, b: human }), T0 + MIN);
      const theirs = await agreed(s, line(21), T0 + 5 * MIN);
      const games = async () => [...new Set((await residentsHumanList(s.sql, 20)).sides.map((x) => x.game))];
      expect(await games()).toEqual([older, theirs]);
      await s.sql.run("INSERT INTO fairplay_duel_noticed (user_id, at) VALUES (?, ?)", s.ann.id, T0);
      expect(await games()).toEqual([theirs, older]);
    });

    it("a noticed player's next game goes to our program as it ends, before older ones, whatever their devices send; their next search waits for it, at most `holdMs`", async () => {
      const s = await setup();
      const cat = (await createGuest(s.sql, T0, "Cat")).user;
      const dan = (await createGuest(s.sql, T0, "Dan")).user;
      const moves = line(20);
      const older = await s.play(moves, T0, { w: cat.id, b: dan.id });
      const now = T0 + (FAIRPLAY.duel.settleMinutes + 1) * MIN;
      const theirs = await s.play(line(21), now - 1000);
      const listed = async (at: number) => (await residentsJudgeList(s.sql, 20, at)).games.map((g) => g.game);
      expect(await listed(now)).toEqual([older]);
      expect(await noticedHold(s.sql, s.ann.id, now)).toBeNull();
      await s.sql.run("INSERT INTO fairplay_duel_noticed (user_id, at) VALUES (?, ?)", s.ann.id, T0);
      expect(await listed(now)).toEqual([theirs, older]);
      expect(await noticedHold(s.sql, s.ann.id, now)).toBe(now + FAIRPLAY.duel.odds.notice.holdMs);
      expect(await noticedHold(s.sql, s.bob.id, now)).toBeNull();
      // (Scored, then priced: the answer is in, and nothing holds their search.)
      await program(s.sql, {}, { w: human, b: human }, now);
      expect(await noticedHold(s.sql, s.ann.id, now)).not.toBeNull();
      await price(s.sql, { w: PLAIN, b: PLAIN }, now);
      expect(await noticedHold(s.sql, s.ann.id, now)).toBeNull();
      // (A game a person could have played: no longer noticed.)
      expect(await noticed(s.sql, s.ann.id)).toBeNull();
    });
  });

  it("N2 (the #1127 review): the case page's press sends 1 v 1 games to the deep check with no engine server configured", async () => {
    const s = await setup();
    const { sql, d1 } = s;
    await agreed(s, line(132), T0);
    const eric = (await createGuest(sql, T0, "Eric")).user;
    await sql.run("UPDATE users SET email = 'eric@example.com' WHERE id = ?", eric.id);
    const cookie = `hc_session=${await createSession(sql, eric.id, Date.now())}`;
    const res = (await handleAdmin(
      new Request(`https://hunchess.test/admin/fairplay/case/${s.ann.id}`, { method: "POST", body: new URLSearchParams({ action: "deep" }), headers: { cookie, origin: "https://hunchess.test", "content-type": "application/x-www-form-urlencoded" } }),
      { DB: d1, ADMIN_EMAILS: "eric@example.com" },
    ))!;
    expect(res.status).toBe(303);
    expect(decodeURIComponent(res.headers.get("location")!)).toContain("1 v 1: 1 games sent to the deep check");
    expect((await residentsDeepList(sql, 20, T0 + MIN)).sides.some((x) => x.side === "w")).toBe(true);
  });

  it("past Maia's range at watch: a game the deep check gave up on isn't asked for again", async () => {
    const s = await setup();
    await s.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 2450, 60, 40, 20, 20, 0, ?)", s.ann.id, T0 - MIN);
    const id = await agreed(s, line(140), T0);
    await price(s.sql, { w: [0.4, 0.3], b: PLAIN }, T0 + 2 * MIN);
    expect((await duelRelevel(s.sql, s.ann.id, T0 + 3 * MIN))!.verdict.deepFirst).toEqual([id]);
    const level = (await side(s.sql, id, "w")).L;
    for (let k = 1; k <= FAIRPLAY.duel.deep.failTries; k++) await residentDeep(s.sql, { game: id, side: "w", level, failed: true }, T0 + (3 + k) * MIN);
    expect((await side(s.sql, id, "w")).want).toBeUndefined();
  });

  it("past Maia's range at watch: the newest game given up on, the next older one is asked for instead", async () => {
    const s = await setup();
    await s.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 2450, 60, 40, 20, 20, 0, ?)", s.ann.id, T0 - MIN);
    const older = await agreed(s, line(140), T0);
    await price(s.sql, { w: [0.4, 0.3], b: PLAIN }, T0 + 2 * MIN);
    const newer = await agreed(s, line(141, 40), T0 + 10 * MIN);
    await s.sql.run("UPDATE ranked_1v1_games SET checked = json_remove(json_set(checked, '$.w.f', ?), '$.w.want', '$.w.t'), server_wait = 0 WHERE id = ?", FAIRPLAY.duel.deep.failTries, newer);
    await s.sql.run("UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.w.want', '$.w.t'), server_wait = 0 WHERE id = ?", older);
    // (Moves a person there finds as often as an engine: nothing for the two games together, so the watch stays a watch.)
    await price(s.sql, { w: [0.85, 0.1], b: PLAIN }, T0 + 12 * MIN);
    const v = (await duelRelevel(s.sql, s.ann.id, T0 + 13 * MIN))!.verdict;
    expect(v).toMatchObject({ level: "watch", deepFirst: [newer, older] });
    expect((await side(s.sql, newer, "w")).want).toBeUndefined();
    expect((await side(s.sql, older, "w")).want).toMatch(/past Maia's range/);
  });

  it("past Maia's range at watch: the newest game there goes to it at tier 1, once a watch, and its read makes the review on its own bars", async () => {
    const s = await setup();
    const A = FAIRPLAY.duel.above;
    await s.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 2450, 60, 40, 20, 20, 0, ?)", s.ann.id, T0 - MIN);
    const id = await agreed(s, line(140), T0);
    // (Moves a person at the top of Maia's range finds 40% of the time: over the watch bar, under the review bar, on the devices' numbers.)
    await price(s.sql, { w: [0.4, 0.3], b: PLAIN }, T0 + 2 * MIN);
    const v = (await duelRelevel(s.sql, s.ann.id, T0 + 3 * MIN))!.verdict;
    expect(v).toMatchObject({ level: "watch", deepFirst: [id] });
    expect(v.signals.aboveRun!.evidence).toBeGreaterThanOrEqual(A.watch.start);
    expect(v.signals.aboveRun!.evidence).toBeLessThan(A.review.start);
    expect(await side(s.sql, id, "w")).toMatchObject({ t: 1, want: expect.stringMatching(/past Maia's range/) });
    expect((await row(s.sql, id))!.server_wait).toBe(2);
    await deep(s.sql, () => engine, [0.4, 0.3], T0 + 4 * MIN);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    const d = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 6 * MIN }))!.duel!;
    expect(d).toMatchObject({ level: "review", deepFirst: [], signals: { read: "deep", aboveRun: { games: 1, bar: A.deep.start, deep: true } } });
  });
});

describe("the human-move check (v2): the level and our program's prices", () => {
  const wait = async (sql: Sql, id: string) => (await sql.first<{ human_wait: number }>("SELECT human_wait FROM ranked_1v1_games WHERE id = ?", id))!.human_wait;

  it("a settled game: each person's side read against who they were (their trail), its moves listed for pricing with their scored classes", async () => {
    const s = await setup();
    const moves = line(700);
    const id = await agreed(s, moves, T0);
    const w = await side(s.sql, id, "w");
    expect(w).toMatchObject({ L: duelAnchorLevel({ r: 1500, rd: 350 }, null), A: null });
    expect(w.m[0]).toHaveLength(12);
    expect(JSON.parse((await s.sql.first<{ trail: string }>("SELECT trail FROM fairplay_duel_trail WHERE user_id = ?", s.ann.id))!.trail)).toEqual([[1500, 350]]);
    const { sides } = await residentsHumanList(s.sql, 20);
    expect(sides.map((x) => x.side).sort()).toEqual(["b", "w"]);
    const ws = sides.find((x) => x.side === "w")!;
    expect(ws).toMatchObject({ game: id, level: w.L, moves });
    expect(ws.plies).toHaveLength(w.m.length);
    for (const p of ws.plies) expect(p.near).toContain(moves[p.ply]);
    // (A ply whose judge's top 8 are all sound carries the judge's best score, for our program to score Maia's other likely moves.)
    for (const p of ws.plies) expect(p.best === undefined).toBe(p.near.length + p.good.length < FAIRPLAY.duel.human.fullTop);
    const trail = Array.from({ length: FAIRPLAY.duel.human.anchor.games }, () => [1200, 60]);
    await s.sql.run("UPDATE fairplay_duel_trail SET trail = ? WHERE user_id = ?", JSON.stringify(trail), s.ann.id);
    await s.sql.run("UPDATE ranked_1v1 SET rating = 2000, rd = 60 WHERE user_id = ?", s.ann.id);
    const id2 = await agreed(s, line(701), T0 + 60 * MIN);
    const pre = JSON.parse((await row(s.sql, id2))!.pre!).w;
    expect(await side(s.sql, id2, "w")).toMatchObject({ L: duelAnchorLevel({ r: pre.r, rd: pre.rd }, { r: 1200, rd: 60 }), A: 1200 });
  });

  it("the program's prices: only at the level asked, each a probability; with nothing left the game leaves the list; one game can then flag", async () => {
    const s = await setup();
    const id = await agreed(s, line(710), T0);
    const { sides } = await residentsHumanList(s.sql, 20);
    const ws = sides.find((x) => x.side === "w")!;
    const prices = Object.fromEntries(ws.plies.map((p) => [p.ply, [RARE[0], RARE[1], RARE[0]]]));
    expect(await residentHuman(s.sql, { game: id, side: "w", level: ws.level + 100, prices }, T0 + 2 * MIN)).toMatchObject({ ok: false, status: 409 });
    const bad = { [ws.plies[0]!.ply]: [1.2, 0, 0], [ws.plies[1]!.ply]: [0.7, 0.7, 0.1] };
    expect(await residentHuman(s.sql, { game: id, side: "w", level: ws.level, prices: bad }, T0 + 2 * MIN)).toEqual({ ok: true, done: false });
    expect(Object.keys((await side(s.sql, id, "w")).h.v)).toEqual([]);
    expect(await residentHuman(s.sql, { game: id, side: "w", level: ws.level, prices }, T0 + 2 * MIN)).toEqual({ ok: true, done: false });
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    const d = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 3 * MIN }))!;
    expect(d.duel!.reasons.join(" ")).toMatch(/one game reads as an engine's: .* against a person at \d+/);
    expect(d.duels[0]!.check!.human).toMatchObject({ level: ws.level, priced: ws.plies.length });
    expect(d.duels[0]!.check!.moves.some((m) => m.find && m.person === RARE[0])).toBe(true);
    const bs = sides.find((x) => x.side === "b")!;
    expect(await residentHuman(s.sql, { game: id, side: "b", level: bs.level, prices: Object.fromEntries(bs.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) }, T0 + 2 * MIN)).toEqual({ ok: true, done: true });
    expect((await residentsHumanList(s.sql, 20)).sides).toEqual([]);
    expect(await wait(s.sql, id)).toBe(0);
  });

  /** Both players settled at a rating before they play. */
  const settledAt = async (s: Awaited<ReturnType<typeof setup>>, rating: number) => {
    for (const u of [s.ann, s.bob]) await s.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, ?, 60, 12, 0, 0, 0, 500)", u.id, rating);
  };

  it("logged only (Jan 1): quick moves are marked with the lower level, their chances there are kept beside the prices, and nothing waits for them or changes with them", async () => {
    const s = await setup();
    await settledAt(s, 2200);
    const moves = line(710);
    const id = await agreed(s, moves, T0);
    const { sides } = await residentsHumanList(s.sql, 20);
    const ws = sides.find((x) => x.side === "w")!;
    // (Every move of these games took 3 s.)
    expect(ws.low).toBe(ws.level - FAIRPLAY.duel.quick.below);
    const clocks = duelClocks(300_000, 0, moves.map(() => 3000));
    expect(ws.plies.some((p) => p.quick)).toBe(true);
    for (const p of ws.plies) expect(!!p.quick, `ply ${p.ply}`).toBe(clocks[p.ply]! > FAIRPLAY.duel.quick.leftMs);
    const prices = Object.fromEntries(ws.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]]));
    const [a, b2, c] = ws.plies.map((p) => String(p.ply)) as [string, string, string];
    const quick = { [a]: 0.61237, [b2]: 0, [c]: 1.5, "999": 0.2 };
    expect(await residentHuman(s.sql, { game: id, side: "w", level: ws.level, prices, quick, low: ws.low }, T0 + 2 * MIN)).toEqual({ ok: true, done: false });
    const w = await side(s.sql, id, "w");
    // (No probability, and a ply that isn't theirs: left out.)
    expect(w.q).toEqual({ L: ws.level, low: ws.low, v: { [a]: 0.6124, [b2]: 0 } });
    expect(Object.keys(w.h.v)).toHaveLength(ws.plies.length);
    const bs = sides.find((x) => x.side === "b")!;
    const posted = (x: unknown) => residentHuman(s.sql, { game: id, side: "b", level: bs.level, prices: Object.fromEntries(bs.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])), quick: x, low: bs.low }, T0 + 2 * MIN);
    expect(await posted("nonsense")).toEqual({ ok: true, done: true });
    expect(await side(s.sql, id, "b")).not.toHaveProperty("q");
    expect(await wait(s.sql, id)).toBe(0);
  });

  it("chances asked at another lower level (the setting changed between) are never kept under the new one", async () => {
    const s = await setup();
    await settledAt(s, 2200);
    const id = await agreed(s, line(710), T0);
    const ws = (await residentsHumanList(s.sql, 20)).sides.find((x) => x.side === "w")!;
    const [a, b2, c] = ws.plies.map((p) => String(p.ply)) as [string, string, string];
    const posted = (ply: string, p: number, low: number | undefined, at: number) => residentHuman(s.sql, { game: id, side: "w", level: ws.level, prices: { [ply]: [0.5, 0.3, 0.5] }, quick: { [ply]: p }, low }, T0 + at * MIN);
    await posted(a, 0.6, ws.low, 2);
    const quick = FAIRPLAY.duel.quick as { below: number };
    const was = quick.below;
    try {
      quick.below = was - 200;
      // (Asked before the change, posted after it: left out, its price kept.)
      await posted(b2, 0.3, ws.low, 3);
      expect((await side(s.sql, id, "w")).q).toEqual({ L: ws.level, low: ws.low, v: { [a]: 0.6 } });
      await posted(c, 0.2, ws.level - quick.below, 4);
      const w = await side(s.sql, id, "w");
      expect(w.q).toEqual({ L: ws.level, low: ws.level - quick.below, v: { [c]: 0.2 } });
      expect(Object.keys(w.h.v)).toEqual([a, b2, c]);
    } finally {
      quick.below = was;
    }
  });

  it("a side whose lower level is past Maia's range, or a new account's, is listed as before", async () => {
    const fresh = await setup();
    await agreed(fresh, line(710), T0);
    const news = (await residentsHumanList(fresh.sql, 20)).sides;
    expect(news.map((x) => x.level)).toEqual([2200, 2200]);
    for (const x of news) expect(x.low === undefined && !x.plies.some((p) => p.quick)).toBe(true);
    const s = await setup();
    await settledAt(s, 1300);
    await agreed(s, line(710), T0);
    const { sides } = await residentsHumanList(s.sql, 20);
    expect(sides.length).toBe(2);
    for (const x of sides) {
      expect(x.level).toBeLessThan(FAIRPLAY.duel.human.levelMin + FAIRPLAY.duel.quick.below);
      expect(x).not.toHaveProperty("low");
      expect(x.plies.some((p) => p.quick)).toBe(false);
    }
  });

  it("S1, N3: a game waiting for its prices holds the level; a side the program fails to price lets go of it at once, with a note for a person", async () => {
    // (The note is for a case a 1 v 1 flag holds at review: where enforcement reviews. Pooled, the pool's own read lets them go: anticheat-pool.test.ts.)
    using _ = enforcement("review");
    const s = await setup();
    const id = await agreed(s, line(720), T0);
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 2 * MIN);
    expect((await duelFlagList(s.sql))[0]).toMatchObject({ userId: s.ann.id, level: "review" });
    // (Its prices asked for again: nothing is read meanwhile, and the level stays as it was.)
    await s.sql.run("UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.w.h'), human_wait = 1 WHERE id = ?", id);
    expect(await duelRelevel(s.sql, s.ann.id, T0 + 3 * MIN)).toMatchObject({ verdict: { level: "review" }, held: true });
    const w = await side(s.sql, id, "w");
    expect(await residentHuman(s.sql, { game: id, side: "w", level: w.L, failed: true }, T0 + 4 * MIN)).toEqual({ ok: true, done: false });
    expect(await duelFlagList(s.sql)).toEqual([]);
    const log = await s.sql.all<{ reason: string | null }>("SELECT reason FROM fairplay_log WHERE user_id = ? ORDER BY id", s.ann.id);
    expect(log.some((l) => /back to none/.test(l.reason ?? ""))).toBe(true);
  });

  it("S2: after a person's decision, a game is read at least at the top of the rating she had then, not as who she was 50 games before", async () => {
    const s = await setup();
    const a = FAIRPLAY.duel.human.anchor;
    await s.sql.run("INSERT INTO fairplay_duel_trail (user_id, trail) VALUES (?, ?)", s.ann.id, JSON.stringify(Array.from({ length: a.games }, () => [1300, 60])));
    await s.sql.run("UPDATE ranked_1v1 SET rating = 1800, rd = 60 WHERE user_id = ?", s.ann.id);
    const before = await agreed(s, line(910), T0);
    expect((await side(s.sql, before, "w")).L).toBe(1300 + a.rdTimes * 60 + a.growth);
    expect(await decide(s.sql, s.ann.id, "clear", "admin:someone", "a real improver; the games look human", T0 + 10 * MIN)).toMatchObject({ ok: true });
    const after = await agreed(s, line(911), T0 + 20 * MIN);
    const pre = JSON.parse((await row(s.sql, after))!.pre!).w as { r: number; rd: number };
    expect((await side(s.sql, after, "w")).L).toBe(Math.round(pre.r + a.rdTimes * pre.rd));
  });

  it("Fable's point 5: an anchored side is priced at the top of their rating too, and a review reads it there (a watch before)", async () => {
    using _ = enforcement("review");
    const s = await setup();
    const a = FAIRPLAY.duel.human.anchor;
    // (Ann settled at 1700, her rating 50 games before 1500: read at 1770 for a watch, at 1820 for a review.)
    await s.sql.run("INSERT INTO fairplay_duel_trail (user_id, trail) VALUES (?, ?)", s.ann.id, JSON.stringify(Array.from({ length: a.games }, () => [1500, 60])));
    await s.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 1700, 60, 60, 30, 30, 0, ?)", s.ann.id, T0 - MIN);
    const id = await agreed(s, line(930), T0);
    const w = await side(s.sql, id, "w");
    expect(w).toMatchObject({ L: 1500 + a.rdTimes * 60 + a.growth, T: 1700 + a.rdTimes * 60, A: 1500 });
    expect(w.Thi).toBeUndefined();
    // (Listed twice: at its level, then at the top of her rating; Bob's side once.)
    const { sides } = await residentsHumanList(s.sql, 20);
    const asks = sides.filter((x) => x.side === "w");
    expect(asks.map((x) => x.level)).toEqual([w.L, w.T]);
    expect(asks[1]!.plies).toEqual(asks[0]!.plies);
    expect(sides.filter((x) => x.side === "b")).toHaveLength(1);
    const at = (level: number) => residentHuman(s.sql, { game: id, side: "w", level, prices: Object.fromEntries(asks[0]!.plies.map((p) => [p.ply, [RARE[0], RARE[1], RARE[0]]])) }, T0 + 2 * MIN);
    // (Priced at her level alone: a watch, held there while the top's prices wait; nothing a review reads.)
    expect(await at(w.L)).toEqual({ ok: true, done: false });
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("watch");
    // (Bob's side priced too: every side has its level's prices, and the game still waits in the list for Ann's at the top. The #1157
    // review's S5: without that the game left the list, the top was never asked for, and no anchored game was ever reviewed.)
    const bobs = sides.find((x) => x.side === "b")!;
    await residentHuman(s.sql, { game: id, side: "b", level: bobs.level, prices: Object.fromEntries(bobs.plies.map((p) => [p.ply, [PLAIN[0], PLAIN[1], PLAIN[0]]])) }, T0 + 2 * MIN);
    expect(await wait(s.sql, id)).toBe(1);
    expect((await residentsHumanList(s.sql, 20)).sides.map((x) => [x.side, x.level])).toEqual([["w", w.T]]);
    expect(await residentHuman(s.sql, { game: id, side: "w", level: w.T + 1, prices: {} }, T0 + 2 * MIN)).toMatchObject({ ok: false, status: 409 });
    // (Priced at the top too: kept apart, and the review reads it there.)
    expect(await at(w.T)).toEqual({ ok: true, done: true });
    expect(await wait(s.sql, id)).toBe(0);
    const priced = await side(s.sql, id, "w");
    expect(priced.ht.L).toBe(w.T);
    expect(Object.keys(priced.ht.v)).toEqual(Object.keys(priced.h.v));
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("review");
    const d = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 3 * MIN }))!;
    expect(d.duel!.reasons.join(" ")).toMatch(/one game reads as an engine's: .* against a person at 1820/);
    // (The deep check asks for the top too, and keeps its prices there beside its level's.)
    await checkDuelGames(s.sql, s.ann.id);
    const list = (await residentsDeepList(s.sql, 20, T0 + 3 * MIN)) as { sides: { game: string; side: "w" | "b"; level: number; top?: number; plies: { ply: number }[] }[] };
    const ds = list.sides.find((x) => x.game === id && x.side === "w")!;
    expect(ds).toMatchObject({ level: w.L, top: w.T });
    const fens = duelPositions(line(930));
    const scores = Object.fromEntries(ds.plies.map((p) => [String(p.ply), [...new Set([line(930)[p.ply]!, ...legalMoves(fens[p.ply]!)])].slice(0, 4).map((m, i) => [m, i === 0 ? 0.56 : 0.5 - i / 100])]));
    const chances = Object.fromEntries(ds.plies.map((p) => [String(p.ply), [RARE[0], RARE[1], RARE[0]]]));
    // (A read without the top's prices, or with only some of them, is refused: within the range it would replace the devices' read and
    // leave the review nothing to read in this game for good (an older program answering this server's ask). The #1157 review's S1.)
    const some = Object.fromEntries(Object.entries(chances).slice(1));
    for (const topPrices of [undefined, {}, some]) {
      expect(await residentDeep(s.sql, { game: id, side: "w", level: w.L, scores, prices: chances, ...(topPrices ? { topPrices } : {}) }, T0 + 4 * MIN)).toMatchObject({ ok: false, status: 400 });
      const kept = await side(s.sql, id, "w");
      expect(kept.dm).toBeUndefined();
      expect(kept.want).toBeTruthy();
      expect((await duelRelevel(s.sql, s.ann.id, T0 + 4 * MIN))!.verdict.level).toBe("review");
    }
    expect(await residentDeep(s.sql, { game: id, side: "w", level: w.L, scores, prices: chances, topPrices: chances }, T0 + 4 * MIN)).toEqual({ ok: true, done: true });
    const read = await side(s.sql, id, "w");
    expect(read.dht).toMatchObject({ L: w.T });
    expect(Object.keys(read.dht.v).length).toBe(read.dm.length);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("review");
    const before = (await duelRelevel(s.sql, s.ann.id, T0 + 5 * MIN))!;
    expect(before.verdict.level).toBe("review");
    expect(before.verdict.signals.reviewEvidence).toBeGreaterThan(0);
    expect(before.held).toBeUndefined();
    // (The #1157 review's N4. Prices taken at another level than the side's review level aren't read (its level moved on): the review
    // has nothing to read there, the top is asked for again, and while it waits the level holds.)
    await s.sql.run("UPDATE ranked_1v1_games SET checked = json_set(checked, '$.w.ht.L', ?1, '$.w.dht.L', ?1), human_wait = 1 WHERE id = ?2", w.T + 7, id);
    const after = (await duelRelevel(s.sql, s.ann.id, T0 + 6 * MIN))!;
    expect(after.verdict.signals.reviewEvidence).toBe(0);
    expect(after).toMatchObject({ verdict: { level: "review" }, held: true });
    expect((await residentsHumanList(s.sql, 20)).sides.map((x) => [x.side, x.level])).toEqual([["w", w.T]]);
  });

  it("V2: past Maia's range one game reviews from its own bar; a new account seeded high isn't past it (N1)", async () => {
    const s = await setup();
    await s.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 2450, 60, 40, 20, 20, 0, ?)", s.ann.id, T0 - MIN);
    const id = await agreed(s, line(920), T0);
    expect(await side(s.sql, id, "w")).toMatchObject({ L: FAIRPLAY.duel.human.levelMax, hi: 1 });
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 2 * MIN);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    const d = (await caseDetail(s.sql, s.ann.id, { email: false, now: T0 + 3 * MIN }))!.duel!;
    expect(d).toMatchObject({ level: "review", signals: { above: 1, fast: null, aboveRun: { games: 1, bar: FAIRPLAY.duel.above.review.start, deep: false } } });
    const t = await setup();
    await t.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 1900, ?, 0, 0, 0, 0, NULL)", t.ann.id, RANKED_1V1.rating.startRd);
    const g = await agreed(t, line(921), T0);
    const w = await side(t.sql, g, "w");
    expect(w.L).toBe(FAIRPLAY.duel.human.levelMax);
    expect(w.hi).toBeUndefined();
  });

  it("N3: a level back to none while the case still holds them (the games left the window): a note for a person", async () => {
    using _ = enforcement("review");
    const s = await setup();
    await agreed(s, line(930), T0);
    await price(s.sql, { w: RARE, b: PLAIN }, T0 + 2 * MIN);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("review");
    await duelRelevel(s.sql, s.ann.id, T0 + (FAIRPLAY.duel.windowDays + 1) * 24 * 60 * MIN);
    const log = await s.sql.all<{ action: string; reason: string }>("SELECT action, reason FROM fairplay_log WHERE user_id = ? ORDER BY id", s.ann.id);
    expect(log.at(-1)).toMatchObject({ action: "note", reason: expect.stringMatching(/^1 v 1: their level is back to none \(it was review/) });
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("review");
  });

  it("S4: a side the program fails to price is marked and listed after every other; priced later, its mark goes", async () => {
    const s = await setup();
    const g1 = await agreed(s, line(960), T0);
    const g2 = await agreed(s, line(961), T0 + 10 * MIN);
    const head = (await residentsHumanList(s.sql, 1)).sides[0]!;
    expect(head.game).toBe(g1);
    expect(await residentHuman(s.sql, { game: g1, side: head.side, level: head.level, failed: true }, T0 + 20 * MIN)).toEqual({ ok: true, done: false });
    expect((await side(s.sql, g1, head.side)).hf).toBe(T0 + 20 * MIN);
    const order = (await residentsHumanList(s.sql, 20)).sides.map((x) => `${x.game}:${x.side}`);
    expect(order.at(-1)).toBe(`${g1}:${head.side}`);
    expect(order.indexOf(`${g2}:w`)).toBeLessThan(order.indexOf(`${g1}:${head.side}`));
    await residentHuman(s.sql, { game: g1, side: head.side, level: head.level, prices: Object.fromEntries(head.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) }, T0 + 30 * MIN);
    expect((await side(s.sql, g1, head.side)).hf).toBeUndefined();
  });
});

describe("the schedule and the digest", { timeout: 60_000 }, () => {
  it("the same games settled a few queries a run read as they do settled at once: the same numbers, levels and cases", async () => {
    const answers = async (queries: number) => {
      const { sql, ann, bob, play } = await setup();
      const who = { w: () => engine, b: human };
      for (let k = 0; k < 14; k++) {
        const moves = line(700 + k);
        const id = await play(moves, T0 + k * 10 * MIN);
        // (One ply neither device scored, so the game waits for our program, and settles by the schedule.)
        const { [String(duelJudgePlies(moves).at(-1)!)]: _, ...some } = reports(moves, who);
        await post(sql, ann, id, some, T0 + k * 10 * MIN);
        await post(sql, bob, id, some, T0 + k * 10 * MIN);
      }
      const late = T0 + (FAIRPLAY.duel.programWaitHours * 60 + 200) * MIN;
      let runs = 0;
      while (await sql.first("SELECT 1 AS n FROM ranked_1v1_games WHERE fair_at IS NULL")) {
        await duelRun(sql, late, { queries });
        if (++runs > 20) throw new Error("the games never all settled");
      }
      await price(sql, { w: RARE, b: PLAIN }, late + MIN);
      const said = JSON.stringify([await sql.all("SELECT id, checked, fair_at, server_wait FROM ranked_1v1_games ORDER BY id"), await sql.all("SELECT user_id, status, reason, opened_at FROM fairplay_cases")]);
      return { runs, cases: await sql.all<{ user_id: string }>("SELECT user_id FROM fairplay_cases"), ann, said: said.replaceAll(ann.id, "Ann").replaceAll(bob.id, "Bob") };
    };
    const [full, small] = [await answers(Infinity), await answers(40)];
    expect(full.runs).toBe(1);
    expect(small.runs).toBeGreaterThan(5);
    expect(small.said).toBe(full.said);
    expect(full.cases.map((c) => c.user_id)).toEqual([full.ann.id]);
  });

  it("the case page's level is detection's when the newest games have nothing to read, and a cleared game past the slow total's days isn't one of its inputs", async () => {
    const s = await setup();
    for (let k = 0; k < 6; k++) {
      await agreed(s, line(10 + k), T0 + k * 10 * MIN);
      await price(s.sql, { w: RARE, b: PLAIN }, T0 + k * 10 * MIN + 2 * MIN);
    }
    const none = JSON.stringify({ done: true, src: "devices", at: 1, m: [] });
    const add = (id: string, at: number, moves: string, checked: string | null, keep: string | null) =>
      s.sql.run(
        "INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce, checked, kept, fair_at) VALUES (?, ?, ?, 'blitz', '1-0', 'resign', ?, '1,1', ?, ?, 'x', ?, ?, 1)",
        id, s.ann.id, s.bob.id, moves, at, at, checked, keep,
      );
    for (let k = 0; k < 28; k++) await add(`S${k}`, T0 + 70 * MIN + k, "e2e4 e7e5", `{"w":${none},"b":${none}}`, null);
    const now = T0 + 90 * MIN;
    const kept = JSON.stringify({ w: { a: [[], []] } });
    await add("OLD", now - (FAIRPLAY.duel.slow.days + 1) * 86_400_000, "", null, kept);
    await add("NEW", now - (FAIRPLAY.duel.slow.days - 1) * 86_400_000, "", null, kept);
    const level = (await duelVerdict(s.sql, s.ann.id, now))!.level;
    expect(level).toBe("review");
    const d = (await caseDetail(s.sql, s.ann.id, { email: false, now }))!;
    expect(d.duel).toMatchObject({ level });
    expect(d.duels).toHaveLength(30);
    expect((await duelEvidence(s.sql, s.ann.id, now)).inputs.filter((g) => g.kept).map((g) => g.id)).toEqual(["NEW"]);
  });

  it("a cheating report's place (Dec 31): the player's games past Maia's range wait first with a true reason, those they play next too; inside the range, and the other player's side, nothing changes", async () => {
    const s = await setup();
    const bob = await signInWithIdentity(s.sql, s.bob, "email", "bob@example.com", {}, T0 - MIN);
    await s.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 2450, 60, 40, 20, 20, 0, ?)", s.ann.id, T0 - MIN);
    const past = await agreed(s, line(960), T0, { w: human, b: human });
    const inside = await agreed(s, line(961), T0 + 10 * MIN, { w: human, b: human });
    await s.sql.run("UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.w.want', '$.w.t', '$.b.want', '$.b.t'), server_wait = 0");
    await s.sql.run("UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.w.hi') WHERE id = ?", inside);
    expect(await reportPlayer(s.sql, bob, s.ann.id, "Cheating", past.slice(0, 5), T0 + 20 * MIN)).toEqual({ ok: true });
    expect(await side(s.sql, past, "w")).toMatchObject({ want: "a cheating report asked for it", t: 0 });
    expect((await row(s.sql, past))!.server_wait).toBe(1);
    expect((await side(s.sql, past, "b")).want).toBeUndefined();
    for (const c of ["w", "b"] as const) expect((await side(s.sql, inside, c)).want).toBeUndefined();
    expect(await caseOf(s.sql, s.ann.id)).toBeNull();
    // (What she plays next, while the place takes it in; then as anyone's.)
    const next = await agreed(s, line(962), T0 + 60 * MIN, { w: human, b: human });
    expect(await side(s.sql, next, "w")).toMatchObject({ hi: 1, want: "a cheating report asked for it", t: 0 });
    const later = await agreed(s, line(963), T0 + 20 * MIN + FAIRPLAY.reports.placeNextDays * 86_400_000, { w: human, b: human });
    expect((await side(s.sql, later, "w")).want).not.toBe("a cheating report asked for it");
    expect((await residentsDeepList(s.sql, 20, T0 + 70 * MIN)).sides.slice(0, 2).map((x) => `${x.game}:${x.side}`)).toEqual([`${next}:w`, `${past}:w`]);
  });

  it("S4: settling goes on until the run's query budget; the digest gives the deep check's queue by tier and warns when the oldest waits too long", async () => {
    const { sql, play } = await setup();
    for (let k = 0; k < 14; k++) await play(line(140 + k, 12), T0 + k * 1000);
    const late = T0 + (FAIRPLAY.duel.programWaitHours * 60 + 1) * MIN;
    expect((await duelRun(sql, late, { queries: 60 })).settled).toBeLessThan(14);
    expect((await duelRun(sql, late)).settled).toBeGreaterThan(0);
    expect(await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE fair_at IS NULL")).toEqual({ n: 0 });
    // (New accounts' first games tier 2, from their tenth on tier 3: each waits for the plies nobody scored.)
    expect(await duelDigestLine(sql, late)).toBe("**1 v 1:** review 0, watch 0; 0 games waiting to settle; the deep check: tier 2: 10 (the oldest 24 h), tier 3: 4 (the oldest 24 h); 0 games waiting for the human-move check's prices. An engine's moves in games in a row, to the silent pool: in the last day 0 by two games and 0 by three to six, in all 0 and 0.");
    await play(line(160, 12), T0 + 61 * MIN);
    expect(await duelDigestLine(sql, T0 + 61 * MIN + (FAIRPLAY.duel.programWaitHours + FAIRPLAY.duel.alertHours + 1) * 3_600_000)).toMatch(/^⚠️ \*\*1 v 1:\*\*.* 1 games waiting to settle \(the oldest \d+ h\)/);
  });
});

// (Each test plays up to a dozen whole games through both devices, pricing and the deep check: 60 s, as boss-kit-parity's.)
describe("HunChess AntiCheat's silent pool (Dec 2; FAIRPLAY.anticheat; fairplay-pool.ts)", { timeout: 60_000 }, () => {
  const ev = (sql: Sql, user: string) => sql.all<{ kind: string; game: string | null; opp: string | null; points: number | null; detail: string | null }>("SELECT kind, game, opp, points, detail FROM anticheat_events WHERE user_id = ? ORDER BY id", user);
  const rec = (sql: Sql, user: string) => sql.first<{ rating: number; rd: number; ladder: number | null; peak: number | null; streak: number; games: number }>("SELECT rating, rd, ladder, peak, streak, games FROM ranked_1v1 WHERE user_id = ?", user);
  const poolRow = (sql: Sql, user: string) => sql.first<{ since: number; again: number; locked_at: number | null; mode: string | null; snap: string | null; snap_at: number | null; level: number | null }>("SELECT since, again, locked_at, mode, snap, snap_at, level FROM anticheat_pool WHERE user_id = ?", user);
  /** One game both devices agree on, priced, read by the deep check and its draw scored by our program, as Ann plays it (`ann`: her numbers). */
  async function poolGame(s: Awaited<ReturnType<typeof setup>>, k: number, at: number, ann: "engine" | "human", plies = 60) {
    const moves = line(2000 + k, plies);
    const id = await agreed(s, moves, at, { w: ann === "engine" ? () => engine : human, b: human });
    await price(s.sql, { w: ann === "engine" ? RARE : PLAIN, b: PLAIN }, at + 2 * MIN);
    // (Ann's side only: Bob's, a new account's, may wait at tier 2, and he plays as a person.)
    await deep(s.sql, ann === "engine" ? () => engine : human, ann === "engine" ? RARE : PLAIN, at + 3 * MIN, "w");
    await scoreDraw(s.sql, id, { w: ann === "engine" ? () => engine : human, b: human }, at + 3 * MIN);
    return id;
  }
  /** Ann with a ranked record (one game played), then pooled at `at` by `mode`'s detection (null: as a person's pooling, no automatic release). */
  async function pooled(at: number, mode: "1v1" | "crowd" | null = "1v1") {
    const s = await setup();
    await s.play(line(1999), at - 20 * MIN);
    await setCase(s.sql, s.ann.id, "pool", "detection", mode === "crowd" ? "level ban: 50 v 50, a test" : "1 v 1: a test", at, null, mode);
    return s;
  }

  it("pool entry: a review level pools them quietly; their 1 v 1 record then is kept, and their pool games are read at the level they had", async () => {
    const s = await setup();
    await s.play(line(1998), T0 - 20 * MIN);
    const before = await rec(s.sql, s.ann.id);
    const id = await poolGame(s, 0, T0, "engine");
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    expect(await eligibleForRanked(s.sql, s.ann.id)).toBe(true);
    const row = (await poolRow(s.sql, s.ann.id))!;
    expect(row).toMatchObject({ again: 0, locked_at: null, mode: "1v1" });
    // (Pooled as the game settled: the record then already had this game in it.)
    expect(JSON.parse(row.snap!).rating).toBeGreaterThan(before!.rating);
    const next = await poolGame(s, 1, T0 + 10 * MIN, "human");
    expect((await side(s.sql, next, "w")).L).toBe((await poolRow(s.sql, s.ann.id))!.level);
    // (Deep-checked first, as a player in review's: read already.)
    expect((await side(s.sql, next, "w")).dm).toBeDefined();
    expect(id).not.toBe(next);
  });

  it("the lock: still cheating in the pool, past twice the review bars; pooled until a person decides; their own moves never scored again, the opponent's by our program", async () => {
    const s = await pooled(T0);
    let k = 0;
    while (!(await poolRow(s.sql, s.ann.id))?.locked_at && k < 4) await poolGame(s, 10 + k, T0 + ++k * 10 * MIN, "engine");
    expect((await poolRow(s.sql, s.ann.id))!.locked_at).not.toBeNull();
    expect(k).toBeLessThanOrEqual(2);
    const log = await s.sql.all<{ action: string; by: string; reason: string }>("SELECT action, by, reason FROM fairplay_log WHERE user_id = ? ORDER BY id", s.ann.id);
    expect(log.at(-1)).toMatchObject({ action: "locked", by: "anticheat", reason: expect.stringMatching(/^locked in the pool \(2 times the review bars\)/) });
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    // (The pool tab and the morning digest name the lock, for a person.)
    expect((await poolPlayers(s.sql)).find((p) => p.userId === s.ann.id)).toMatchObject({ locked: expect.any(Number), release: null });
    expect(await caseOf(s.sql, s.bob.id)).toBeNull();
    expect(await fairPlayDigest(s.sql, T0 + 50 * MIN)).toMatch(/Engine pool: 1; locked, for a person to review for a ban, 1: </);
    // A game after the lock: both devices are still asked, as in any game (no tell: the #1139 review's m4), and Ann's answer is dropped;
    // our program scores Bob's moves alone; Ann's side is never checked, priced or deep-read.
    const moves = line(2100);
    const id = await s.play(moves, T0 + 60 * MIN);
    const req = judgeRequest(id, moves)!;
    expect(await judgeAsks(s.sql, { id, moves, players: { w: s.ann.id, b: s.bob.id } })).toEqual({ w: req, b: req });
    expect(await post(s.sql, s.ann, id, reports(moves, { w: () => engine, b: human }), T0 + 61 * MIN)).toEqual({ ok: true, settled: false });
    expect(JSON.parse((await row(s.sql, id))!.judged ?? "{}").w).toBeUndefined();
    const list = (await residentsJudgeList(s.sql, 20, T0 + 70 * MIN)).games.find((g) => g.game === id)!;
    expect(list.plies.every((p) => p % 2 === 1)).toBe(true);
    await program(s.sql, { [id]: moves }, { w: () => engine, b: human }, T0 + 70 * MIN);
    const checks = JSON.parse((await row(s.sql, id))!.checked!);
    expect(checks.w).toBeUndefined();
    expect(checks.b).toMatchObject({ src: "resident", done: true });
    expect((await residentsHumanList(s.sql, 20)).sides.some((x) => x.game === id && x.side === "w")).toBe(false);
    expect((await residentsDeepList(s.sql, 20, T0 + 71 * MIN)).sides.some((x) => x.game === id && x.side === "w")).toBe(false);
    // Clean games never release a locked player (they aren't even read): a person decides. A ban undoes nothing (Rank Protection lists
    // what they took from the games themselves).
    for (let j = 0; j < 2; j++) await poolGame(s, 30 + j, T0 + (80 + j * 10) * MIN, "human");
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    const kept = await rec(s.sql, s.ann.id);
    await decide(s.sql, s.ann.id, "ban", "admin:someone", "engine in the pool, past the lock", T0 + 300 * MIN);
    expect(await ev(s.sql, s.ann.id)).toEqual([]);
    expect(await rec(s.sql, s.ann.id)).toEqual(kept);
    expect(await poolRow(s.sql, s.ann.id)).toBeNull();
  });

  it("a pooled player whose rating rose in the pool is still locked: a pool game is anchored against their record when pooled, not the live rating (the #1157 review's S2)", async () => {
    const s = await pooled(T0);
    const snap = JSON.parse((await poolRow(s.sql, s.ann.id))!.snap!) as { rating: number; rd: number };
    // (Winning in the pool: her live rating far above the level her pool games are read at.)
    await s.sql.run("UPDATE ranked_1v1 SET rating = 2350, rd = 60 WHERE user_id = ?", s.ann.id);
    let k = 0;
    while (!(await poolRow(s.sql, s.ann.id))?.locked_at && k < 4) {
      const id = await poolGame(s, 40 + k, T0 + ++k * 10 * MIN, "engine");
      const w = await side(s.sql, id, "w");
      // (Read from the pooled record: not anchored by the live rating, so priced once, at the pool's level, and the lock reads it there.)
      expect(w.R).toEqual([snap.rating, snap.rd]);
      expect(w.L).toBe((await poolRow(s.sql, s.ann.id))!.level);
      expect(w.T).toBeUndefined();
      expect(w.ht).toBeUndefined();
      await s.sql.run("UPDATE ranked_1v1 SET rating = rating + 10 WHERE user_id = ?", s.ann.id);
    }
    expect((await poolRow(s.sql, s.ann.id))!.locked_at).not.toBeNull();
    expect(k).toBeLessThanOrEqual(2);
    // (Bob isn't pooled: his side keeps no record but the game's own.)
    expect((await side(s.sql, (await s.sql.first<{ id: string }>("SELECT id FROM ranked_1v1_games ORDER BY ended_at DESC LIMIT 1"))!.id, "b")).R).toBeUndefined();
  });

  it("the Weekly Cup's prize hold: a locked winner's games, which nobody scores, count as unread at once: waiting for them held the honest winners' prizes for 72 hours (Jan 1, 2027, the version 1 proof)", async () => {
    const s = await pooled(T0);
    await s.sql.run("UPDATE anticheat_pool SET locked_at = ? WHERE user_id = ?", T0 + MIN, s.ann.id);
    const moves = line(2100);
    const id = await s.play(moves, T0 + 10 * MIN);
    // (Not settled yet: Bob's side is still to be scored.)
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toBe("waiting");
    await s.sql.run("UPDATE ranked_1v1_games SET fair_at = ? WHERE id = ?", T0 + 12 * MIN, id);
    expect(await side(s.sql, id, "w")).toEqual({});
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toEqual({ unread: 1 });
    // (Freed or banned before the prize is checked, which takes the pool's row away: still nobody's to score.)
    await setCase(s.sql, s.ann.id, "cleared", "admin:test", "freed", T0 + 20 * MIN);
    expect(await poolRow(s.sql, s.ann.id)).toBeNull();
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toEqual({ unread: 1 });
    await setCase(s.sql, s.ann.id, "banned", "admin:test", "banned", T0 + 21 * MIN);
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toEqual({ unread: 1 });
  });

  it("the Weekly Cup's prize hold: a locked winner's game from before the lock, scored but never deep-checked, is unread and never counts as read (the review of Jan 1, 2027)", async () => {
    const s = await pooled(T0);
    const id = await agreed(s, line(2101), T0 + 10 * MIN);
    expect(await side(s.sql, id, "w")).toMatchObject({ done: true });
    expect((await side(s.sql, id, "w")).dm).toBeUndefined();
    await s.sql.run("UPDATE anticheat_pool SET locked_at = ? WHERE user_id = ?", T0 + 20 * MIN, s.ann.id);
    for (let k = 0; k < 2; k++) {
      expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toEqual({ unread: 1 });
      // (The deep check's list lets a locked player's side go unread.)
      expect((await residentsDeepList(s.sql, 20, T0 + (30 + k) * MIN)).sides.filter((x) => x.game === id && x.side === "w")).toEqual([]);
    }
  });

  it("the Weekly Cup's prize hold: a winner locked after their games were asked for, then freed, has them asked for again (the review's second look)", async () => {
    const s = await setup();
    await s.sql.run("UPDATE ranked_1v1 SET games = 200, rd = 50");
    const id = await agreed(s, line(2102), T0 + 10 * MIN, { w: human, b: human });
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toBe("waiting");
    await setCase(s.sql, s.ann.id, "pool", "detection", "1 v 1: a test", T0 + 15 * MIN, null, "1v1");
    await s.sql.run("UPDATE anticheat_pool SET locked_at = ? WHERE user_id = ?", T0 + 20 * MIN, s.ann.id);
    expect((await residentsDeepList(s.sql, 20, T0 + 30 * MIN)).sides.filter((x) => x.game === id && x.side === "w")).toEqual([]);
    expect(await side(s.sql, id, "w")).toMatchObject({ cup: 1 });
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toEqual({ unread: 1 });
    await setCase(s.sql, s.ann.id, "cleared", "admin:test", "freed", T0 + 40 * MIN);
    expect(await eventDeepCheck(s.sql, [id], s.ann.id)).toBe("waiting");
    expect(await side(s.sql, id, "w")).toMatchObject({ want: "a Weekly Cup prize", cup: 1 });
  });

  it("pooled while anchored by a climb: her pool games' review level is the top of the pooled record, priced there, and the lock reads them (the #1157 review's S2)", async () => {
    const s = await setup();
    const a = FAIRPLAY.duel.human.anchor;
    // (Ann settled at 1700, her rating 50 games before 1500, pooled there: her pool games read at 1770 for a watch, 1820 for a review.)
    await s.sql.run("INSERT INTO fairplay_duel_trail (user_id, trail) VALUES (?, ?)", s.ann.id, JSON.stringify(Array.from({ length: a.games }, () => [1500, 60])));
    await s.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, last_at) VALUES (?, 1700, 60, 60, 30, 30, 0, ?)", s.ann.id, T0 - MIN);
    await setCase(s.sql, s.ann.id, "pool", "detection", "1 v 1: a test", T0, null, "1v1");
    await s.sql.run("UPDATE ranked_1v1 SET rating = 2000 WHERE user_id = ?", s.ann.id);
    let k = 0;
    while (!(await poolRow(s.sql, s.ann.id))?.locked_at && k < 4) {
      const id = await poolGame(s, 50 + k, T0 + ++k * 10 * MIN, "engine");
      expect(await side(s.sql, id, "w")).toMatchObject({ L: 1500 + a.rdTimes * 60 + a.growth, T: 1700 + a.rdTimes * 60, R: [1700, 60] });
    }
    expect((await poolRow(s.sql, s.ann.id))!.locked_at).not.toBeNull();
    expect(k).toBeLessThanOrEqual(2);
  });

  it("pooled by the crowd before any ranked 1 v 1 game, then winning in the pool: never anchored by the live rating (the #1157 delta review's S1)", async () => {
    const s = await setup();
    await setCase(s.sql, s.ann.id, "pool", "detection", "level ban: 50 v 50, a test", T0, null, "crowd");
    expect((await poolRow(s.sql, s.ann.id))?.snap).toBeNull();
    const r = RANKED_1V1.rating;
    for (let k = 0; k < 5; k++) {
      const id = await poolGame(s, 60 + k, T0 + (k + 1) * 10 * MIN, "human");
      const w = await side(s.sql, id, "w");
      const level = (await poolRow(s.sql, s.ann.id))!.level!;
      // (No record to keep: the settled record whose top is the pool's level stands in, so the game is read there for both, whatever
      // her live rating. Without it the second game was priced again at 2220, then 2320, 2420 and past Maia's range.)
      expect(w.L).toBe(level);
      expect(w.R).toEqual([level - FAIRPLAY.duel.human.anchor.rdTimes * r.minRd, r.minRd]);
      expect(w.T).toBeUndefined();
      await s.sql.run("UPDATE ranked_1v1 SET rating = ?, rd = 60 WHERE user_id = ?", 2100 + 100 * k, s.ann.id);
    }
  });

  it("two locked players' devices hear what anyone's does at a first post: never `settled: true` early (the delta review's D4)", async () => {
    const s = await pooled(T0);
    await setCase(s.sql, s.bob.id, "pool", "detection", "1 v 1: a test", T0, null, "1v1");
    for (const u of [s.ann, s.bob]) expect(await lockPool(s.sql, u.id, T0 + MIN)).toBe(true);
    const moves = line(2200);
    const id = await s.play(moves, T0 + 10 * MIN);
    const req = judgeRequest(id, moves)!;
    expect(await judgeAsks(s.sql, { id, moves, players: { w: s.ann.id, b: s.bob.id } })).toEqual({ w: req, b: req });
    // (Settled at once, nobody checks either; each device still hears "not settled", as at a normal game's first post, and nothing's kept.)
    expect((await row(s.sql, id))!.fair_at).not.toBeNull();
    for (const u of [s.ann, s.bob]) expect(await post(s.sql, u, id, reports(moves, { w: () => engine, b: human }), T0 + 11 * MIN)).toEqual({ ok: true, settled: false });
    expect((await row(s.sql, id))!.judged).toBeNull();
  });

  /** Pool games until their case leaves the pool, a person's each: how many it took (never more than `max`). */
  async function playOut(s: Awaited<ReturnType<typeof setup>>, from: number, at: (k: number) => number, max = FAIRPLAY.anticheat.release.personAfterGames, plies: (k: number) => number = () => 60): Promise<string[]> {
    const ids: string[] = [];
    while (ids.length < max && (await caseOf(s.sql, s.ann.id))?.status === "pool") ids.push(await poolGame(s, from + ids.length, at(ids.length), "human", plies(ids.length)));
    return ids;
  }

  it("the release: their pool games say a person on the deep check; their 1 v 1 record goes back to what it was when pooled, each pool game an `undone` event", async () => {
    const s = await pooled(T0);
    const snap = await rec(s.sql, s.ann.id);
    const ids = [await poolGame(s, 40, T0 + 10 * MIN, "human")];
    expect((await rec(s.sql, s.ann.id))!.rating).not.toBe(snap!.rating);
    ids.push(...(await playOut(s, 41, (k) => T0 + (k + 2) * 10 * MIN)));
    expect(ids.length).toBeGreaterThanOrEqual(FAIRPLAY.anticheat.release.games);
    const c = await caseOf(s.sql, s.ann.id);
    expect(c).toMatchObject({ status: "watch", decided_by: "anticheat", reason: expect.stringMatching(/^released from the engine pool: released: \d+ clean pool games, a person's moves/) });
    const after = await rec(s.sql, s.ann.id);
    expect({ ...after, games: 0 }).toEqual({ ...snap, games: 0 });
    expect(after!.games).toBe(snap!.games + ids.length);
    const events = await ev(s.sql, s.ann.id);
    expect(events.map((e) => [e.kind, e.game, e.opp])).toEqual(ids.map((id) => ["undone", id, s.bob.id]));
    expect(await poolRow(s.sql, s.ann.id)).toBeNull();
    // (The closer watch after a release, as after a person's: RELEASE_WATCH reads the line.)
    expect(await s.sql.first(`SELECT 1 AS n WHERE ${RELEASE_WATCH("?1", "?2")}`, s.ann.id, T0)).toBeTruthy();
  });

  /** Ann with enough clean pool games to be released, and one more at `at` that still waits for the deep check, which alone holds her there. */
  async function heldByOne(at: number) {
    // (Pooled as by a person while they play, so nothing releases them before the last one.)
    const s = await pooled(T0, null);
    for (let k = 0; k < 8; k++) await poolGame(s, 40 + k, T0 + (k + 1) * 10 * MIN, "human");
    const id = await agreed(s, line(2060), at, { w: human, b: human });
    await price(s.sql, { w: PLAIN, b: PLAIN }, at + 2 * MIN);
    await scoreDraw(s.sql, id, { w: human, b: human }, at + 2 * MIN);
    expect((await side(s.sql, id, "w")).want).toBeDefined();
    await s.sql.run("UPDATE anticheat_pool SET mode = '1v1'");
    expect(await duelRelevel(s.sql, s.ann.id, at + 3 * MIN)).toMatchObject({ acted: "none" });
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    return { s, id };
  }

  /** Ann with enough clean pool games to be released, and one more that has ended at `at` and isn't settled: nobody's numbers have come. */
  async function heldByUnsettled(at: number) {
    const s = await pooled(T0, null);
    for (let k = 0; k < 8; k++) await poolGame(s, 40 + k, T0 + (k + 1) * 10 * MIN, "human");
    const moves = line(2070);
    const id = await s.play(moves, at);
    await s.sql.run("UPDATE anticheat_pool SET mode = '1v1'");
    expect(await duelRelevel(s.sql, s.ann.id, at + MIN)).toMatchObject({ acted: "none" });
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    return { s, id, moves };
  }
  const settleHours = FAIRPLAY.anticheat.release.settleHours;

  it("a pool game that has ended but isn't settled holds the release, and is read once it settles: an engine's keeps them in, a person's lets them out", async () => {
    for (const ann of ["engine", "human"] as const) {
      const at = T0 + 100 * MIN;
      const { s, id, moves } = await heldByUnsettled(at);
      const r = reports(moves, { w: ann === "engine" ? () => engine : human, b: human });
      await post(s.sql, s.ann, id, r, at + 2 * MIN);
      await post(s.sql, s.bob, id, r, at + 2 * MIN);
      await price(s.sql, { w: ann === "engine" ? RARE : PLAIN, b: PLAIN }, at + 3 * MIN);
      await deep(s.sql, ann === "engine" ? () => engine : human, ann === "engine" ? RARE : PLAIN, at + 4 * MIN, "w");
      await scoreDraw(s.sql, id, { w: ann === "engine" ? () => engine : human, b: human }, at + 4 * MIN);
      expect((await caseOf(s.sql, s.ann.id))?.status).toBe(ann === "engine" ? "pool" : "watch");
    }
  });
  /** Ann with enough clean pool games to be released, and one more at `at` that both devices say a person played: only its draw still waits. */
  async function heldByDraw(at: number) {
    const s = await pooled(T0, null);
    for (let k = 0; k < 8; k++) await poolGame(s, 40 + k, T0 + (k + 1) * 10 * MIN, "human");
    const id = await agreed(s, line(2080), at, { w: human, b: human });
    await price(s.sql, { w: PLAIN, b: PLAIN }, at + 2 * MIN);
    await deep(s.sql, human, PLAIN, at + 3 * MIN, "w");
    await s.sql.run("UPDATE anticheat_pool SET mode = '1v1'");
    expect(await duelRelevel(s.sql, s.ann.id, at + 4 * MIN)).toMatchObject({ acted: "none" });
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    return { s, id };
  }

  it("a pool game whose drawn moves our program hasn't scored holds the release: the same numbers let them out at once, an engine's keep them in", async () => {
    const at = T0 + 100 * MIN;
    const { s, id } = await heldByDraw(at);
    await scoreDraw(s.sql, id, { w: human, b: human }, at + 5 * MIN);
    expect(await caseOf(s.sql, s.ann.id)).toMatchObject({ status: "watch", decided_by: "anticheat" });
    // (Both devices sent a person's numbers for an engine's moves.)
    const { s: t, id: lied } = await heldByDraw(at);
    await scoreDraw(t.sql, lied, { w: () => engine, b: human }, at + 5 * MIN);
    expect((await row(t.sql, lied))!.judged).toBeNull();
    expect((await caseOf(t.sql, t.ann.id))?.status).toBe("pool");
    await price(t.sql, { w: RARE, b: PLAIN }, at + 6 * MIN);
    await deep(t.sql, () => engine, RARE, at + 7 * MIN, "w");
    expect((await side(t.sql, lied, "w")).n.agreed).toBe(0);
    expect((await caseOf(t.sql, t.ann.id))?.status).toBe("pool");
  });

  it("a draw our program never scores holds the release for settleHours and no longer", async () => {
    const at = T0 + 100 * MIN;
    const { s } = await heldByDraw(at);
    expect(await duelRelevel(s.sql, s.ann.id, at + settleHours * 60 * MIN - MIN)).toMatchObject({ acted: "none" });
    expect(await duelRelevel(s.sql, s.ann.id, at + settleHours * 60 * MIN + MIN)).toMatchObject({ acted: "release" });
  });

  it("a pooled player's draw comes before older games' draws, and so does the whole of their game if it differs", async () => {
    const s = await setup();
    const [cat, dan] = [(await createGuest(s.sql, T0, "Cat")).user, (await createGuest(s.sql, T0, "Dan")).user];
    const older = await s.play(line(2081), T0, { w: cat.id, b: dan.id });
    const r = reports(line(2081), { w: human, b: human });
    for (const u of [cat, dan]) await post(s.sql, u, older, r, T0 + MIN);
    const id = await agreed(s, line(2082), T0 + 10 * MIN, { w: human, b: human });
    const list = async () => (await residentsJudgeList(s.sql, 20, T0 + 12 * MIN)).games.map((g) => [g.game, g.plies.length > 2 * FAIRPLAY.duel.spotPlies]);
    expect(await list()).toEqual([[older, false], [id, false]]);
    await setCase(s.sql, s.bob.id, "pool", "detection", "1 v 1: a test", T0 + 11 * MIN, null, "1v1");
    expect(await list()).toEqual([[id, false], [older, false]]);
    const g = (await residentsJudgeList(s.sql, 1, T0 + 12 * MIN)).games[0]!;
    const ours = reports(g.moves, { w: () => engine, b: () => engine });
    await residentJudging(s.sql, { game: id, reports: Object.fromEntries(g.plies.map((p) => [String(p), ours[String(p)]!])), version: BUILD }, T0 + 13 * MIN);
    expect(await list()).toEqual([[id, true], [older, false]]);
  });

  it("that wait ends: both devices gone, the schedule settles the game after programWaitHours and reads them again; one that never settles is passed over after settleHours", async () => {
    expect(settleHours).toBeGreaterThan(FAIRPLAY.duel.programWaitHours);
    const at = T0 + 100 * MIN;
    const { s, id } = await heldByUnsettled(at);
    const due = at + FAIRPLAY.duel.programWaitHours * 60 * MIN + MIN;
    await duelRun(s.sql, due);
    expect((await row(s.sql, id))!.fair_at).toBe(due);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("watch");
    // (One whose settling fails at every run stays unsettled.)
    const { s: t } = await heldByUnsettled(at);
    expect(await duelRelevel(t.sql, t.ann.id, at + settleHours * 60 * MIN - MIN)).toMatchObject({ acted: "none" });
    expect(await duelRelevel(t.sql, t.ann.id, at + settleHours * 60 * MIN + MIN)).toMatchObject({ acted: "release" });
  });

  it("the deep check gives up on a game: a pooled player who waited only for it is read again at once, and released", async () => {
    const at = T0 + 100 * MIN;
    const { s, id } = await heldByOne(at);
    const level = (await side(s.sql, id, "w")).L;
    for (let k = 1; k <= FAIRPLAY.duel.deep.failTries; k++) {
      expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
      await residentDeep(s.sql, { game: id, side: "w", level, failed: true }, at + (3 + k) * MIN);
    }
    expect(await caseOf(s.sql, s.ann.id)).toMatchObject({ status: "watch", decided_by: "anticheat" });
  });

  it("a waiting side with nothing for the deep check to read: its wait ends as it's listed, and a pooled player who waited only for it is released", async () => {
    const at = T0 + 100 * MIN;
    const { s, id } = await heldByOne(at);
    // (No level kept: nothing it can read.)
    await s.sql.run("UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.w.L') WHERE id = ?", id);
    expect(await duelRelevel(s.sql, s.ann.id, at + 4 * MIN)).toMatchObject({ acted: "none" });
    expect((await residentsDeepList(s.sql, 20, at + 5 * MIN)).sides.some((x) => x.game === id && x.side === "w")).toBe(false);
    expect((await side(s.sql, id, "w")).want).toBeUndefined();
    expect(await caseOf(s.sql, s.ann.id)).toMatchObject({ status: "watch", decided_by: "anticheat" });
  });

  it("a pool game with every move scored and none countable (won from the opening on, then lost): asked for as it settles, its wait ends at the program's next look, and it never holds up a release", async () => {
    // (A long local run, Jan 1: a game of 108 plies never had a deep read. This is that game's shape, and the whole way through it.)
    const s = await pooled(T0, null);
    for (let k = 0; k < 8; k++) await poolGame(s, 40 + k, T0 + (k + 1) * 10 * MIN, "human");
    const at = T0 + 100 * MIN;
    await s.sql.run("UPDATE anticheat_pool SET mode = '1v1'");
    const moves = line(2061, 108);
    expect(moves.length).toBe(108);
    const id = await agreed(s, moves, at, { w: () => (_m, played) => (played ? 0.995 : 0.99), b: human });
    const w = await side(s.sql, id, "w");
    expect(w.m.length).toBe(judgeRequest(id, moves)!.plies.filter((p) => p % 2 === 0).length);
    expect(w).toMatchObject({ want: "the player is in the pool", t: 0 });
    await price(s.sql, { w: PLAIN, b: PLAIN }, at + 2 * MIN);
    await scoreDraw(s.sql, id, { w: () => (_m, played) => (played ? 0.995 : 0.99), b: human }, at + 2 * MIN);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    // (The program's own look, one side at a time, as the host asks.)
    const list = (await residentsDeepList(s.sql, 1, at + 3 * MIN)).sides;
    expect(list.some((x) => x.game === id && x.side === "w")).toBe(false);
    const after = await side(s.sql, id, "w");
    expect([after.want, after.t, after.dm]).toEqual([undefined, undefined, undefined]);
    expect(await caseOf(s.sql, s.ann.id)).toMatchObject({ status: "watch", decided_by: "anticheat" });
  });

  it("a freed player is off the 1 v 1 tab and the digest at once, not after their next game", async () => {
    const s = await setup();
    await s.play(line(1998), T0 - 20 * MIN);
    await poolGame(s, 0, T0, "engine");
    expect((await duelFlagList(s.sql)).map((f) => [f.userId, f.level])).toEqual([[s.ann.id, "review"]]);
    expect(await duelDigestLine(s.sql, T0 + 5 * MIN)).toContain("review 1, watch 0;");
    await playOut(s, 41, (k) => T0 + (k + 1) * 10 * MIN);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("watch");
    expect(await duelFlagList(s.sql)).toEqual([]);
    expect(await duelDigestLine(s.sql, T0 + 300 * MIN)).toContain("review 0, watch 0;");
  });

  it("the release, and a person's Review at the same moment: in review, its rows as one after the other", async () => {
    // (Pooled as by a person while they play, so nothing releases them before both arrive.)
    const s = await pooled(T0, null);
    for (let k = 0; k < FAIRPLAY.anticheat.release.games; k++) await poolGame(s, 40 + k, T0 + (k + 1) * 10 * MIN, "human");
    await s.sql.run("UPDATE anticheat_pool SET mode = '1v1'");
    const at = T0 + 2 * 60 * MIN;
    await oneAfterTheOther(s.m, s.ann.id, ["review"], [(q) => duelRelevel(q, s.ann.id, at), (q) => decide(q, s.ann.id, "review", "admin:x", "a closer look", at)], 60);
  });

  it("the release reads every pool game since the pooling, however old: games nine days apart release (the #1139 delta review's D1)", async () => {
    const s = await pooled(T0);
    const DAY = 24 * 60 * MIN;
    const ids = await playOut(s, 160, (k) => T0 + (k * 9 + 1) * DAY);
    expect((ids.length - 1) * 9).toBeGreaterThan(FAIRPLAY.duel.windowDays);
    expect(await caseOf(s.sql, s.ann.id)).toMatchObject({ status: "watch", decided_by: "anticheat", reason: expect.stringMatching(/released: \d+ clean pool games/) });
    expect((await ev(s.sql, s.ann.id)).length).toBe(ids.length);
  });

  it("neither locked nor released after `release.personAfterGames` read pool games: a person looks, said once, and nothing changes for the player", async () => {
    const s = await pooled(T0);
    const R = FAIRPLAY.anticheat.release as { personAfterGames: number };
    const was = R.personAfterGames;
    const notes = async () => (await s.sql.all<{ reason: string }>("SELECT reason FROM fairplay_log WHERE user_id = ? AND reason LIKE 'still pooled after%'", s.ann.id)).map((x) => x.reason);
    try {
      // (Fewer than the release needs, so these games settle nothing.)
      R.personAfterGames = FAIRPLAY.anticheat.release.games - 2;
      for (let k = 0; k < R.personAfterGames + 1; k++) {
        expect(await notes()).toHaveLength(k < R.personAfterGames ? 0 : 1);
        await poolGame(s, 40 + k, T0 + (k + 1) * 10 * MIN, "human");
      }
      expect(await notes()).toEqual([`still pooled after ${R.personAfterGames} games read, neither locked nor released: a person decides`]);
    } finally {
      R.personAfterGames = was;
    }
    expect(await longPooled(s.sql, T0 + 320 * MIN)).toMatchObject([{ userId: s.ann.id, days: 0, games: FAIRPLAY.anticheat.release.personAfterGames }]);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    // (Another stay's line doesn't count, and a locked player has their own.)
    await s.sql.run("UPDATE anticheat_pool SET since = ?", T0 + 315 * MIN);
    expect(await longPooled(s.sql, T0 + 320 * MIN)).toEqual([]);
  });

  // (The review of the four pieces joined, F1.)
  for (const [what, minutes, readFirst, level] of [
    ["from the pool, still waiting for the deep check", 5, false, "watch"],
    ["from before the pooling, still waiting for the deep check", -5, false, "watch"],
    ["from before a person's last decision, still waiting for the deep check", -15, false, "none"],
    ["from the pool, already read", 5, true, "none"],
  ] as const)
    it(`a crowd match ${what} when 1 v 1 releases them, ${level === "watch" ? "counts once it's read" : "never counts after it"}`, { timeout: 60_000 }, async () => {
      const s = await pooled(T0);
      await s.sql.run("UPDATE fairplay_cases SET decided_at = ?, decided_by = 'admin:test' WHERE user_id = ?", T0 - 10 * MIN, s.ann.id);
      const add = (lobby: string, score: number, at = T0 + 5 * MIN) =>
        s.sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves, deep_queued) VALUES (?, ?, 'crowd', ?, 14, 1500, ?, 'none', ?, '[]', 1)", s.ann.id, lobby, at, score, JSON.stringify({ evidence: score, score }));
      const read = async (lobby: string, at: number) => {
        await s.sql.run("UPDATE fairplay_matches SET deep_done = 1, deep_queued = 0 WHERE lobby = ?", lobby);
        return (await relevel(s.sql, s.ann.id, at))!.verdict.level;
      };
      await add("POOLA", FAIRPLAY.levels.watch, T0 + minutes * MIN);
      if (readFirst) await read("POOLA", T0 + 6 * MIN);
      // (One more that waits either way: with none, nothing is written down.)
      await add("POOLB", 0);
      for (let g = 1; (await caseOf(s.sql, s.ann.id))?.status === "pool" && g < 12; g++) await poolGame(s, 40 + g, T0 + g * 10 * MIN, "human");
      expect(await caseOf(s.sql, s.ann.id)).toMatchObject({ status: "watch", decided_by: "anticheat" });
      expect(await read("POOLB", T0 + 300 * MIN)).toBe("none");
      expect(await read("POOLA", T0 + 301 * MIN)).toBe(level);
    });

  it("only 1 v 1's own pooling is released by its pool games: one the crowd's ban level made, or a person's, stays for its own rule or a person (the #1139 review's M1)", async () => {
    for (const mode of ["crowd", null] as const) {
      const s = await pooled(T0, mode);
      expect(await poolRow(s.sql, s.ann.id)).toMatchObject({ mode });
      for (let k = 0; k < FAIRPLAY.anticheat.release.games + 1; k++) await poolGame(s, 90 + k, T0 + (k + 1) * 10 * MIN, "human");
      expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
      // (Still locked by 1 v 1's pool games, whoever pooled them.)
      let j = 0;
      while (!(await poolRow(s.sql, s.ann.id))?.locked_at && j < 4) await poolGame(s, 120 + j, T0 + (200 + ++j * 10) * MIN, "engine");
      expect((await poolRow(s.sql, s.ann.id))!.locked_at).not.toBeNull();
    }
  });

  it("a case in review stays in review: 1 v 1's review level pools only from none or watch (the #1139 review's M1)", async () => {
    const s = await setup();
    await s.play(line(1998), T0 - 20 * MIN);
    await setCase(s.sql, s.ann.id, "review", "reports", "reported for cheating", T0 - 10 * MIN);
    await poolGame(s, 0, T0, "engine");
    await poolGame(s, 1, T0 + 10 * MIN, "engine");
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("review");
    expect(await poolRow(s.sql, s.ann.id)).toBeNull();
    expect(await eligibleForRanked(s.sql, s.ann.id)).toBe(false);
    // (Their level is on the 1 v 1 tab for the person deciding.)
    expect((await duelFlagList(s.sql)).find((f) => f.userId === s.ann.id)).toMatchObject({ level: "review", status: "review" });
  });

  it("a second pooling within againDays of a release goes to a person: never released on its own", async () => {
    const s = await pooled(T0);
    await decide(s.sql, s.ann.id, "release", "admin:someone", "", T0 + MIN);
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("cleared");
    await setCase(s.sql, s.ann.id, "pool", "detection", "1 v 1: again", T0 + 2 * MIN, null, "1v1");
    expect(await poolRow(s.sql, s.ann.id)).toMatchObject({ again: 1 });
    const log = await s.sql.all<{ action: string; reason: string }>("SELECT action, reason FROM fairplay_log WHERE user_id = ? ORDER BY id", s.ann.id);
    expect(log.at(-1)).toMatchObject({ action: "note", reason: expect.stringMatching(/^pooled again within 90 days of a release: a person decides/) });
    for (let k = 0; k < FAIRPLAY.anticheat.release.games + 1; k++) await poolGame(s, 80 + k, T0 + (k + 1) * 10 * MIN, "human");
    expect((await caseOf(s.sql, s.ann.id))?.status).toBe("pool");
    // (Past againDays, a pooling is a first one again.)
    const t = await pooled(T0);
    await decide(t.sql, t.ann.id, "release", "admin:someone", "", T0 + MIN);
    await setCase(t.sql, t.ann.id, "pool", "detection", "1 v 1: much later", T0 + (FAIRPLAY.anticheat.againDays + 1) * 24 * 60 * MIN, null, "1v1");
    expect(await poolRow(t.sql, t.ann.id)).toMatchObject({ again: 0 });
  });

  it("two ways out at once undo the pool once: one restore, one `undone` event a game (the #1139 review's m1)", async () => {
    const s = await pooled(T0, null);
    const snap = await rec(s.sql, s.ann.id);
    const ids = [await poolGame(s, 140, T0 + 10 * MIN, "human"), await poolGame(s, 141, T0 + 20 * MIN, "human"), await poolGame(s, 142, T0 + 30 * MIN, "human")];
    await Promise.all([setCase(s.sql, s.ann.id, "watch", "anticheat", "released: a test", T0 + 40 * MIN), setCase(s.sql, s.ann.id, "watch", "anticheat", "released: a test", T0 + 40 * MIN)]);
    expect((await ev(s.sql, s.ann.id)).map((e) => e.game)).toEqual(ids);
    expect({ ...(await rec(s.sql, s.ann.id)), games: 0 }).toEqual({ ...snap, games: 0 });
    expect(await poolRow(s.sql, s.ann.id)).toBeNull();
  });

  it("a player pooled before rows were kept adopts one as their next pool game settles: no mode (a person releases them), their record then, and a release undoes only games after it (the #1139 review's n1)", async () => {
    const s = await setup();
    await s.play(line(1999), T0 - 20 * MIN);
    await s.sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'pool', 'pooled before Dec 2', ?, ?)", s.ann.id, T0, T0);
    const first = await poolGame(s, 150, T0 + 10 * MIN, "human");
    const row = (await poolRow(s.sql, s.ann.id))!;
    expect(row).toMatchObject({ since: T0, mode: null });
    expect(row.snap_at).toBeGreaterThan(T0 + 10 * MIN);
    const adopted = await rec(s.sql, s.ann.id);
    const later = [await poolGame(s, 151, T0 + 20 * MIN, "human"), await poolGame(s, 152, T0 + 30 * MIN, "human")];
    await decide(s.sql, s.ann.id, "release", "admin:someone", "", T0 + 60 * MIN);
    // (The first game's rating stays as the adopted record had it: no event for it.)
    expect((await ev(s.sql, s.ann.id)).map((e) => e.game)).toEqual(later);
    expect(later).not.toContain(first);
    expect({ ...(await rec(s.sql, s.ann.id)), games: 0 }).toEqual({ ...adopted, games: 0 });
  });
});

describe("an account deleted while its 1 v 1 games are read (Dec 24): no level, trail or case is left for it", () => {
  it("their level worked out again", async () => {
    const { left, done } = await deletedMeanwhile(async () => {
      const s = await setup();
      await agreed(s, line(110), T0);
      await price(s.sql, { w: RARE, b: PLAIN }, T0 + 2 * MIN);
      // (The pricing read their level already: started over, so a first level is written.)
      for (const t of ["fairplay_duel", "fairplay_cases", "fairplay_log", "anticheat_pool"]) await s.sql.run(`DELETE FROM ${t}`);
      return { m: s.m, who: s.ann, now: T0 + 3 * MIN, run: (sql) => duelRelevel(sql, s.ann.id, T0 + 3 * MIN) };
    });
    expect(left).toEqual([]);
    expect(done.m.db.prepare("SELECT COUNT(*) AS n FROM fairplay_duel").get()).toMatchObject({ n: 1 });
  }, 60_000);

  it("the second device's scores, which settle the game: its trail", async () => {
    const { left, done } = await deletedMeanwhile(async () => {
      const s = await setup();
      const moves = line(110);
      const id = await s.play(moves, T0);
      const r = reports(moves, { w: () => engine, b: human });
      await post(s.sql, s.ann, id, r, T0 + MIN);
      expect(s.m.db.prepare("SELECT COUNT(*) AS n FROM fairplay_duel_trail").get()).toMatchObject({ n: 0 });
      return { m: s.m, who: s.ann, now: T0 + MIN, run: (sql) => post(sql, s.bob, id, r, T0 + MIN) };
    });
    expect(left).toEqual([]);
    expect(done.m.db.prepare("SELECT COUNT(*) AS n FROM fairplay_duel_trail").get()).toMatchObject({ n: 2 });
  }, 60_000);
});
