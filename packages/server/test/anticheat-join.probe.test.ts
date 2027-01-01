// Probes for the review of claude/anticheat-full-file at add33f1e (reports/review-anticheat-join.md). The helpers are fairplay-duel-detection.test.ts's.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FAIRPLAY, RANKED_1V1 } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves, type JudgeReport } from "@chessroyale/chess";
import { duelJudgePlies, duelJudgeVersion, duelPositions } from "@chessroyale/chess/duel";
import type { FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { caseOf, onReleaseWatch, purgeEvidence, recordFairPlay, relevel, roomOnly, setCase } from "../src/fairplay.ts";
import { acceptJudging, duelRelevel, residentDeep, residentHuman, residentsDeepList, residentsHumanList } from "../src/fairplay-duel.ts";
import { filesRun, fileOf } from "../src/fairplay-file.ts";
import { recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { memoryDb } from "./memory-db.ts";

const pairLimit = RANKED_1V1.pair as { gamesPerDay: number; pointsPerDay: number };
const pairWas = { ...pairLimit };
beforeAll(() => Object.assign(pairLimit, { gamesPerDay: Infinity, pointsPerDay: Infinity }));
afterAll(() => Object.assign(pairLimit, pairWas));

const T0 = 1_800_000_000_000;
const MIN = 60_000;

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

/** Both devices' reports for a game: `w` scores White's moves this way, `b` Black's. */
function reports(moves: string[], who: { w: (ply: number) => (m: string, p: boolean) => number; b: (ply: number) => (m: string, p: boolean) => number }) {
  const fens = duelPositions(moves);
  return Object.fromEntries(duelJudgePlies(moves).map((p) => [String(p), report(fens[p]!, moves[p]!, (p % 2 === 0 ? who.w : who.b)(p))]));
}

/** Maia's chances as our residents' program would price a side: [near the engine's best, good] (a person almost never finds it, or plays it plainly). */
const RARE = [0.03, 0.12] as const;
const PLAIN = [0.5, 0.3] as const;

/** Our residents' program pricing every side waiting (the human-move check), each side's moves at the chances given for it. */
async function price(sql: any, at: { w: readonly [number, number]; b: readonly [number, number] }, now: number) {
  for (let i = 0; i < 50; i++) {
    const { sides } = await residentsHumanList(sql, 20);
    if (!sides.length) return;
    for (const s of sides) await residentHuman(sql, { game: s.game, side: s.side, level: s.level, prices: Object.fromEntries(s.plies.map((p) => [p.ply, [at[s.side][0], at[s.side][1], at[s.side][0]]])) }, now);
  }
}

const row = (sql: any, id: string) =>
  sql.first<{ checked: string | null; judged: string | null; fair_at: number | null; server_wait: number; pre: string | null }>("SELECT checked, judged, fair_at, server_wait, pre FROM ranked_1v1_games WHERE id = ?", id);

type Sql = any;
type Who = { w: (ply: number) => (m: string, p: boolean) => number; b: (ply: number) => (m: string, p: boolean) => number };
const side = async (sql: Sql, id: string, c: "w" | "b") => JSON.parse((await row(sql, id))!.checked ?? "{}")[c] ?? {};
const post = (sql: Sql, user: { id: string }, id: string, r: Record<string, JudgeReport>, at: number, version: { app: string; engine: string } | undefined = BUILD) => acceptJudging(sql, user, { game: id, reports: r, ...(version ? { version } : {}) }, at);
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
async function agreed(s: any, moves: string[], at: number, who: Who = { w: () => engine, b: human }) {
  const id = await s.play(moves, at);
  const r = reports(moves, who);
  await post(s.sql, s.ann, id, r, at + MIN);
  await post(s.sql, s.bob, id, r, at + MIN);
  return id;
}


const DAY = 86_400_000;
async function setup() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const ann = (await createGuest(sql, T0 - 90 * DAY, "Ann")).user;
  const bob = (await createGuest(sql, T0 - 90 * DAY, "Bob")).user;
  let n = 0;
  const play = async (moves: string[], endedAt: number) => {
    const id = `G${"ABCDEFGHJKLMNPQRSTUVWXYZ"[n++ % 24]}AAA-${endedAt}`;
    await recordDuel(sql, { id, players: { w: ann.id, b: bob.id }, control: "blitz", result: "1-0", reason: "resign", moves, times: moves.map(() => 3000), startedAt: endedAt - 5 * MIN, endedAt } satisfies FinishedDuel);
    return id;
  };
  return { sql, ann, bob, play };
}
const OPEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
const room = (said: string): FairMove[] =>
  said.split("").map((c, i) => {
    const [move, loss] = ({ b: ["f1b5", 0], s: ["d2d4", 2], g: ["b1c3", 4], a: ["a2a3", 12] } as const)[c as "b" | "s" | "g" | "a"];
    return { ply: 22 + 2 * i, fen: OPEN, move, best: "f1b5", loss, bestExp: 0.55, near: 2, gap: 2, crowd: 40, crowdFound: 22, thinkMs: 6000, away: 0, legal: 27, top: ["f1b5", "d2d4", "f1c4"], room: { f1b5: [10, 16000, 0], d2d4: [8, 12160, 2], b1c3: [10, 14800, 4], a2a3: [12, 17040, 12] } } satisfies FairMove;
  });
let made = 0;
const crowd = (sql: any, id: string, at: number, said = "bbsbbbbbs") => recordFairPlay(sql, id, { lobby: `R${++made}`, mode: "crowd", moves: room(said) }, at);
/** One pool game as Ann plays it, read by the deep check (fairplay-duel-detection.test.ts's). */
async function poolGame(s: any, k: number, at: number, ann: "engine" | "human") {
  const id = await agreed(s, line(2000 + k, 60), at, { w: ann === "engine" ? () => engine : human, b: human });
  await price(s.sql, { w: ann === "engine" ? RARE : PLAIN, b: PLAIN }, at + 2 * MIN);
  await deep(s.sql, ann === "engine" ? () => engine : human, ann === "engine" ? RARE : PLAIN, at + 3 * MIN, "w");
  return id;
}
const log = (sql: any, id: string) => sql.all("SELECT action, by, substr(reason, 1, 60) AS reason FROM fairplay_log WHERE user_id = ? ORDER BY id", id);
const waits = (sql: any) => sql.all("SELECT server_wait AS t, COUNT(*) AS n FROM ranked_1v1_games GROUP BY 1");

describe("an account through every state, all four pieces on", () => {
  it("room watch, 1 v 1's pool, a room line in the pool, the way out, the room again: one case, one pooling, one release", { timeout: 60_000 }, async () => {
    const s = await setup();
    const id = s.ann.id;
    for (let i = 0; i < 12; i++) await crowd(s.sql, id, T0 - 10 * DAY + i * 3_600_000);
    expect([(await caseOf(s.sql, id))?.status, await roomOnly(s.sql, id, T0)]).toEqual(["watch", true]);
    let k = 0;
    while ((await caseOf(s.sql, id))?.status !== "pool" && k < 6) await poolGame(s, k, T0 + ++k * 10 * MIN, "engine");
    expect((await caseOf(s.sql, id))?.status).toBe("pool");
    expect(await s.sql.first("SELECT mode, again FROM anticheat_pool WHERE user_id = ?", id)).toEqual({ mode: "1v1", again: 0 });
    await filesRun(s.sql, T0 + 70 * MIN);
    expect((await fileOf(s.sql, id))?.why).toBe("their case is at pool");
    await crowd(s.sql, id, T0 + 2 * DAY);
    expect((await caseOf(s.sql, id))?.status).toBe("pool");
    let g = 0;
    while ((await caseOf(s.sql, id))?.status === "pool" && g < 20) await poolGame(s, 40 + g, T0 + 3 * DAY + ++g * 10 * MIN, "human");
    const out = T0 + 3 * DAY + 300 * MIN;
    expect(await caseOf(s.sql, id)).toMatchObject({ status: "watch", decided_by: "anticheat" });
    expect(await roomOnly(s.sql, id, out)).toBe(false);
    // The room again: matches from before the release count for nothing; new ones add a line and open nothing more.
    for (let i = 0; i < 12; i++) await crowd(s.sql, id, out + i * 3_600_000);
    const c = await caseOf(s.sql, id);
    expect([c?.status, await onReleaseWatch(s.sql, id, out + DAY, c)]).toEqual(["watch", true]);
    expect(await s.sql.first("SELECT COUNT(*) AS n FROM anticheat_pool WHERE user_id = ?", id)).toEqual({ n: 0 });
    const lines = await log(s.sql, id);
    expect(lines.filter((l: any) => l.action === "pool")).toHaveLength(1);
    expect(lines.filter((l: any) => l.reason.startsWith("released"))).toHaveLength(1);
  });
});

describe("the findings", () => {
  const strong = { score: 12, counted: 14, perf: 2700, evidence: 13, deepChecked: 14, deepMatch: 14 };
  /** Ann pooled by 1 v 1, one crowd match at the ban's one-match bar played in the pool and read by the deep check at `read`, clean 1 v 1 games out. */
  async function inPool(read: "before" | "after") {
    const s = await setup();
    await s.play(line(1999), T0 - 20 * MIN);
    await setCase(s.sql, s.ann.id, "pool", "detection", "1 v 1: a test", T0, null, "1v1");
    await s.sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves, deep_queued) VALUES (?, 'POOLM', 'crowd', ?, 14, 2700, 5, 'none', ?, '[]', 1)", s.ann.id, T0 + 5 * MIN, JSON.stringify({ evidence: 5, score: 5 }));
    const deepRead = async (at: number) => {
      await s.sql.run("UPDATE fairplay_matches SET summary = ?, score = 12, deep_done = 1, deep_queued = 0 WHERE lobby = 'POOLM'", JSON.stringify(strong));
      return relevel(s.sql, s.ann.id, at);
    };
    if (read === "before") await deepRead(T0 + 6 * MIN);
    let g = 0;
    while ((await caseOf(s.sql, s.ann.id))?.status === "pool" && g < 12) await poolGame(s, 40 + g, T0 + ++g * 10 * MIN, "human");
    const status = (await caseOf(s.sql, s.ann.id))?.status;
    const then = read === "after" ? await deepRead(T0 + 300 * MIN) : null;
    return { games: g, status, then, end: (await caseOf(s.sql, s.ann.id))?.status };
  }
  it("read before the way out, an engine's crowd match in the pool locks them", { timeout: 60_000 }, async () => {
    expect((await inPool("before")).end).toBe("pool");
  });
  it("F1: the same match still waiting for the deep check when 1 v 1 lets them out counts once it's read", { timeout: 60_000 }, async () => {
    const r = await inPool("after");
    console.log("F1", JSON.stringify(r));
    expect(r.status).toBe("watch");
    expect(r.then!.verdict.level).not.toBe("none");
  });
  it("F2: 1 v 1's 'back to none' note isn't evidence: a watch the room record alone keeps alive holds nothing 30 days after 1 v 1's", async () => {
    const s = await setup();
    const from = T0 - 60 * DAY;
    await setCase(s.sql, s.ann.id, "watch", "detection", "1 v 1: 5 games, a test", from);
    await s.sql.run("INSERT INTO fairplay_duel (user_id, level, score, verdict, at) VALUES (?, 'watch', 11, '{}', ?)", s.ann.id, from);
    for (let i = 1; i <= 40; i++) {
      await crowd(s.sql, s.ann.id, from + i * DAY);
      if (i === 25) await duelRelevel(s.sql, s.ann.id, from + i * DAY + 1);
      await purgeEvidence(s.sql, from + i * DAY + 2, true);
    }
    console.log("F2", JSON.stringify((await log(s.sql, s.ann.id)).filter((l: any) => !l.reason.startsWith("the room"))));
    expect(await roomOnly(s.sql, s.ann.id, from + 40 * DAY)).toBe(true);
  });
});

it("the time the crowd's look takes with the room's numbers in it (logged)", { timeout: 60_000 }, async () => {
  const s = await setup();
  await setCase(s.sql, s.ann.id, "pool", "detection", "level ban: a test", T0 - 30 * DAY, null, "crowd");
  for (let i = 0; i < 30; i++) await crowd(s.sql, s.ann.id, T0 - 20 * DAY + i * 3_600_000, "bagsagbasbag");
  await s.sql.run("UPDATE fairplay_matches SET deep_done = 1, deep_queued = 0");
  const time = async () => { const t = performance.now(); await relevel(s.sql, s.ann.id, T0); return Math.round(performance.now() - t); };
  const withRoom = [await time(), await time(), await time()];
  await s.sql.run("UPDATE fairplay_matches SET summary = json_remove(summary, '$.room')");
  console.log("ms with the room's picks", withRoom, "without", [await time(), await time(), await time()], (await caseOf(s.sql, s.ann.id))?.status);
});
