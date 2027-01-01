import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FAIRPLAY, RANKED_1V1 } from "@chessroyale/core";
import { duelAnchorLevel, duelClocks } from "@chessroyale/anticheat";
import { START_FEN, applyMove, legalMoves, type JudgeReport } from "@chessroyale/chess";
import { duelJudgePlies, duelJudgeVersion, duelPositions } from "@chessroyale/chess/duel";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../../src/accounts.ts";
import { caseDetail, caseLine, casePage, fairPlayDigest, handleAdmin, poolPlayers } from "../../src/admin.ts";
import { LINKED, RELEASE_WATCH, caseOf, decide, eligibleForRanked, reportPlayer, setCase } from "../../src/fairplay.ts";
import { acceptJudging, checkDuelGames, duelDigestLine, duelEvidence, eventDeepCheck, duelFlagList, duelRelevel, duelRun, duelVerdict, judgeAsks, judgeRequest, residentDeep, residentHuman, residentJudging, residentsDeepList, residentsHumanList, residentsJudgeList } from "../../src/fairplay-duel.ts";
import { fileNow } from "../../src/fairplay-file.ts";
import { retireResidents } from "../../src/residents.ts";
import { lockPool } from "../../src/fairplay-pool.ts";
import { accountDownload, deleteAccount } from "../../src/account-data.ts";
import { purgeDuelGames, recordDuel, type FinishedDuel } from "../../src/ranked.ts";
import { oneAfterTheOther } from "../at-once-lib.ts";
import { deletedMeanwhile } from "../gone-lib.ts";
import { memoryDb } from "../memory-db.ts";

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
  sql.first<{ checked: string | null; judged: string | null; fair_at: number | null; server_wait: number; pre: string | null }>("SELECT checked, judged, fair_at, server_wait, pre FROM ranked_1v1_games WHERE id = ?", id);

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
async function agreed(s: Awaited<ReturnType<typeof setup>>, moves: string[], at: number, who: Who = { w: () => engine, b: human }) {
  const id = await s.play(moves, at);
  const r = reports(moves, who);
  await post(s.sql, s.ann, id, r, at + MIN);
  await post(s.sql, s.bob, id, r, at + MIN);
  return id;
}
const due = T0 + (FAIRPLAY.duel.settleMinutes + 1) * MIN;


describe("a settled game whose prices are still coming", () => {
  it("UNPRICED: isn't said to wait for its first check", async () => {
    using _ = enforcement("review");
    const s = await setup();
    for (let k = 0; k < 5; k++) { await agreed(s, line(10 + k), T0 + k * 10 * MIN); if (k < 4) await price(s.sql, { w: PLAIN, b: PLAIN }, T0 + k * 10 * MIN + 2 * MIN); }
    const open = await s.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE fair_at IS NULL");
    const f = (await fileNow(s.sql, s.ann.id, T0 + 100 * MIN))!;
    console.log("UNPRICED games not checked:", open!.n, "stored:", f.games, "missing:", f.missing);
    expect(f.missing.join(" ")).not.toContain("waiting for the first check");
  });
  it("DEEP: a cleared game the deep check read still counts as read", async () => {
    const { duelKeep, fullFile } = await import("@chessroyale/anticheat");
    const g = { id: "a", at: T0, moves: [], deep: [{ ply: 20 }] as never, source: "devices", score: 1, rating: 1500, opp: 1500 } as never;
    const now_ = fullFile({ duel: [g], crowd: [], duelWaiting: 0 }).games.deep;
    const later = fullFile({ duel: [{ ...(g as object), moves: [], deep: undefined, kept: { a: [[], []] } } as never], crowd: [], duelWaiting: 0 }).games.deep;
    console.log("DEEP before clearing, after:", now_, later, typeof duelKeep);
    expect(later).toBe(now_);
  });
});
