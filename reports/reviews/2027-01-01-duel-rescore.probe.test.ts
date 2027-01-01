import { expect, it, vi } from "vitest";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves, type JudgeReport } from "@chessroyale/chess";
import { duelJudgePlies, duelJudgeVersion, duelPositions } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema } from "../../packages/server/src/accounts.ts";
import { caseOf } from "../../packages/server/src/fairplay.ts";
import { acceptJudging, duelDigestLine, duelRelevel, duelRun, eventDeepCheck, residentHuman, residentJudging, residentsHumanList, residentsJudgeList } from "../../packages/server/src/fairplay-duel.ts";
import { counted } from "../../packages/server/src/query-count.ts";
import { recordDuel } from "../../packages/server/src/ranked.ts";
import { inOrder } from "../../packages/server/test/at-once-lib.ts";
import { memoryDb } from "../../packages/server/test/memory-db.ts";
import { humanPass } from "../../scripts/residents/human.ts";
import { judgeLoop } from "../../scripts/residents/judge.ts";

// Each probe states what should hold: F* fail on 31d4bef1 (the findings), OK* pass (what was checked and holds). D*: the delta look at 43066757
// (F5 and F7 still fail there, left open on purpose).
vi.setConfig({ testTimeout: 120_000 });
const T0 = 1_800_000_000_000;
const MIN = 60_000;
const due = T0 + (FAIRPLAY.duel.settleMinutes + 1) * MIN;
type Score = (m: string, played: boolean) => number;
type Who = { w: (ply: number) => Score; b: (ply: number) => Score };

function line(seed: number, plies = 60): string[] {
  let x = seed;
  const moves: string[] = [];
  let fen = START_FEN;
  for (let i = 0; i < plies; i++) {
    const legal = legalMoves(fen);
    if (!legal.length) break;
    x = (x * 1103515245 + 12345) % 2147483648;
    moves.push(legal[x % legal.length]!);
    fen = applyMove(fen, moves.at(-1)!);
  }
  return moves;
}
const hash = (m: string) => [...m].reduce((a, ch) => a + ch.charCodeAt(0), 0);
const engine: Score = (m, played) => (played ? 0.56 : 0.5 - (hash(m) % 30) / 100);
const human = (ply: number): Score => (m, played) => (played ? (Math.floor(ply / 2) % 2 === 0 ? 0.5 : 0.56) : 0.56 - (hash(m) % 30) / 100);
/** The same position on another build: every number a little lower. */
const shifted = (ply: number): Score => (m, played) => human(ply)(m, played) - 0.01;
const PERSON: Who = { w: human, b: human };
const ENGINE: Who = { w: () => engine, b: human };

function report(fen: string, played: string, score: Score): JudgeReport {
  const all = legalMoves(fen).map((m) => ({ move: m, expected: score(m, m === played) }));
  const top = [...all].sort((a, b) => b.expected - a.expected).slice(0, 8);
  return { top, extra: top.some((t) => t.move === played) ? [] : [all.find((a) => a.move === played)!] };
}
function reports(moves: string[], who: Who, only?: number[]): Record<string, JudgeReport> {
  const fens = duelPositions(moves);
  return Object.fromEntries((only ?? duelJudgePlies(moves)).map((p) => [String(p), report(fens[p]!, moves[p]!, (p % 2 === 0 ? who.w : who.b)(p))]));
}
async function setup() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const people = [];
  for (const n of ["Ann", "Bob", "Cat", "Dan", "Eve", "Fay", "Gus", "Hal"]) people.push((await createGuest(sql, T0, n)).user);
  let n = 0;
  const play = async (moves: string[], at: number, w = people[0]!, b = people[1]!) => {
    const id = `G${"ABCDEFGHJKLM"[n++ % 12]}AAA-${at}`;
    await recordDuel(sql, { id, players: { w: w.id, b: b.id }, control: "blitz", result: "1-0", reason: "resign", moves, times: moves.map(() => 3000), startedAt: at - 5 * MIN, endedAt: at });
    return id;
  };
  const settle = async (moves: string[], at: number, who = PERSON, w = people[0]!, b = people[1]!, build = duelJudgeVersion()) => {
    const id = await play(moves, at, w, b);
    for (const u of [w, b]) await acceptJudging(sql, u, { game: id, reports: reports(moves, who), version: { app: "t", engine: build } }, at + MIN);
    return id;
  };
  return { sql, people, play, settle };
}
type Sql = Awaited<ReturnType<typeof setup>>["sql"];
const row = (sql: Sql, id: string) => sql.first<{ checked: string; judged: string | null; human_wait: number; fair_at: number | null }>("SELECT checked, judged, human_wait, fair_at FROM ranked_1v1_games WHERE id = ?", id);
const sides = async (sql: Sql, id: string) => JSON.parse((await row(sql, id))!.checked);
async function price(sql: Sql, now: number, chance: (near: string[]) => number = () => 0.5) {
  for (let i = 0; i < 50; i++) {
    const list = (await residentsHumanList(sql, 20)).sides;
    if (!list.length) return;
    for (const s of list) await residentHuman(sql, { game: s.game, side: s.side, level: s.level, prices: Object.fromEntries(s.plies.map((p) => [p.ply, [chance(p.near), 0.12, chance(p.near)]])) }, now);
  }
}
/** Our program scores all it's listed, as `who` says. */
async function ours(sql: Sql, who: Who, now: number, build = duelJudgeVersion()) {
  for (let i = 0; i < 20; i++) {
    const { games } = await residentsJudgeList(sql, 20, now);
    if (!games.length) return;
    for (const g of games) await residentJudging(sql, { game: g.game, reports: reports(g.moves, who, g.plies), version: { engine: build } }, now);
  }
}
/** Waits until none of `ids` waits for our numbers, at most `ms`. */
async function taken(sql: Sql, ids: string[], ms: number) {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 250))) {
    const rows = await Promise.all(ids.map((id) => row(sql, id)));
    if (rows.every((r) => r!.judged === null)) return;
  }
}
const world = { stopping: () => false, error: () => {}, log: () => {}, paused: () => {} };
/** The server's residents' routes on this database, as the host's loops call them. */
const apiOf = (sql: Sql, now: number, seen: string[] = []) =>
  ({
    async request(method: string, path: string, opts: { body?: { game?: string } } = {}) {
      const u = new URL(path, "http://x");
      const limit = Number(u.searchParams.get("limit") ?? 3);
      if (opts.body?.game) seen.push(opts.body.game);
      if (u.pathname.endsWith("/judge")) return { status: 200, body: method === "GET" ? await residentsJudgeList(sql, limit, now) : await residentJudging(sql, opts.body, now) };
      if (u.pathname.endsWith("/human")) return { status: 200, body: method === "GET" ? await residentsHumanList(sql, limit) : await residentHuman(sql, opts.body, now) };
      return { status: 200, body: { sides: [] } };
    },
  }) as never;

it("F1: two devices that agree on false numbers and name another build are still found out once a drawn ply differs", async () => {
  const s = await setup();
  const moves = line(10);
  // (Ann's moves are an engine's. Both devices say they're a person's, under a build of their own making.)
  const id = await s.settle(moves, T0, PERSON, s.people[0], s.people[1], "stockfish-none/x");
  const same = await s.settle(line(11), T0 + MIN, PERSON);
  // (Priced first: a correction waits for a side being priced.)
  await price(s.sql, due);
  await ours(s.sql, ENGINE, due + MIN);
  // (The same two under our build's name: found out.)
  expect((await sides(s.sql, same)).w).toMatchObject({ n: { agreed: 0 }, x: expect.anything() });
  const w = (await sides(s.sql, id)).w;
  console.log("F1 white's side after the re-score:", JSON.stringify({ n: w.n, x: w.x }));
  expect(w.n.agreed).toBe(0);
});

it("F2: the host scoring a game's disputed ply on one build and the draw on the next charges no honest device", async () => {
  const s = await setup();
  const moves = line(12);
  const [ann, bob] = s.people;
  const id = await s.play(moves, T0);
  const r = reports(moves, PERSON);
  const { "8": _gone, ...short } = r;
  // (Both on today's build and honest; Ann's app closed before ply 8 was posted.)
  await acceptJudging(s.sql, ann!, { game: id, reports: short, version: { app: "t", engine: duelJudgeVersion() } }, T0 + MIN);
  await acceptJudging(s.sql, bob!, { game: id, reports: r, version: { app: "t", engine: duelJudgeVersion() } }, T0 + MIN);
  // (The host, still on the build before, scores ply 8; then it restarts on today's and scores the draw.)
  await residentJudging(s.sql, { game: id, reports: reports(moves, { w: shifted, b: shifted }, [8]), version: { engine: "the build before" } }, due);
  expect((await sides(s.sql, id)).w.x).toBeUndefined();
  await ours(s.sql, PERSON, due);
  const c = await sides(s.sql, id);
  console.log("F2 charged:", JSON.stringify({ w: c.w.x, b: c.b.x }));
  expect([c.w.x, c.b.x]).toEqual([undefined, undefined]);
});

it("F3: corrected games waiting for their new prices don't hold up a newer game's first pricing", async () => {
  const s = await setup();
  const [a, b, c, d, e, f] = s.people;
  const tried = new Map<string, number>();
  const work = { start: async () => {}, price: async (ask: { plies: { ply: number }[] }) => Object.fromEntries(ask.plies.map((p) => [String(p.ply), [0.5, 0.3, 0.5]])), deep: async () => ({ scores: {}, prices: {} }), reset: () => {} } as never;
  const api = apiOf(s.sql, due);
  const old = [await s.settle(line(20), T0, PERSON, a, b), await s.settle(line(21), T0 + MIN, PERSON, c, d)];
  while (await humanPass(api, world, work, tried));
  // (Every number of ours differs from the devices': both sides of both games are priced again.)
  await ours(s.sql, { w: shifted, b: shifted }, due);
  for (const id of old) expect((await row(s.sql, id))!.human_wait).toBeGreaterThan(0);
  const fresh = await s.settle(line(22), T0 + 5 * MIN, PERSON, e, f);
  for (let i = 0; i < 5; i++) await humanPass(api, world, work, tried);
  console.log("F3 the newer game's human_wait after 5 passes:", (await row(s.sql, fresh))!.human_wait);
  expect((await row(s.sql, fresh))!.human_wait).toBe(0);
});

it("F4: the judge loop goes on to the rest of a game whose drawn ply differs, and to the games after it (real engine)", async () => {
  const s = await setup();
  // (Made-up device numbers, so the real engine differs on each.)
  const ids = [];
  for (let i = 0; i < 4; i++) ids.push(await s.settle(line(30 + i, 14), T0 + i * MIN, PERSON, s.people[2 * i], s.people[2 * i + 1]));
  await price(s.sql, due);
  let stop = false;
  const seen: string[] = [];
  const loop = judgeLoop(apiOf(s.sql, due, seen), { ...world, stopping: () => stop }, 0, 1, 50);
  await taken(s.sql, ids, 30_000);
  stop = true;
  await loop;
  const left = [];
  for (const id of ids) left.push({ posts: seen.filter((x) => x === id).length, waiting: (await row(s.sql, id))!.judged !== null });
  console.log("F4 at the end:", JSON.stringify(left));
  expect(left.every((x) => !x.waiting)).toBe(true);
});

it("F5: a correction to a game settled hours ago doesn't make the digest say pricing is late", async () => {
  const s = await setup();
  await s.settle(line(40), T0);
  await price(s.sql, due);
  const later = T0 + 20 * 60 * MIN;
  expect(await duelDigestLine(s.sql, later)).not.toContain("⚠️");
  await ours(s.sql, { w: shifted, b: shifted }, later);
  const l = await duelDigestLine(s.sql, later + MIN);
  console.log("F5", l.slice(0, 300));
  expect(l).not.toContain("⚠️");
});

it("F6: a moved player whose games are later corrected to a person's has a line saying so on their case", async () => {
  const s = await setup();
  const rare = (sql: Sql, now: number) => price(sql, now, () => 0.03);
  for (const [i, n] of [10, 11].entries()) {
    await s.settle(line(n), T0 + i * 10 * MIN, ENGINE);
    await rare(s.sql, T0 + (12 + i) * MIN);
  }
  const ann = s.people[0]!;
  expect((await caseOf(s.sql, ann.id))?.status).toBe("pool");
  const logs = () => s.sql.all("SELECT action, reason FROM fairplay_log WHERE user_id = ?", ann.id);
  const before = (await logs()).length;
  await ours(s.sql, PERSON, due);
  await price(s.sql, due);
  const v = await duelRelevel(s.sql, ann.id, due);
  console.log("F6 level now:", v?.verdict.level, "odds cross:", v?.verdict.signals.odds.cross, "log lines added:", (await logs()).length - before);
  expect((await logs()).length).toBeGreaterThan(before);
});

it("F7: a price asked before a correction isn't kept for the corrected ply (the side failed once, so nothing waits for it)", async () => {
  const s = await setup();
  const id = await s.settle(line(50), T0);
  for (const a of (await residentsHumanList(s.sql, 20)).sides) await residentHuman(s.sql, { game: a.game, side: a.side, level: a.level, failed: true }, due);
  const asked = (await residentsHumanList(s.sql, 20)).sides.find((a) => a.side === "w")!;
  const drawn = (JSON.parse((await row(s.sql, id))!.judged!).s as number[]).find((p) => p % 2 === 0)!;
  await ours(s.sql, ENGINE, due);
  const now = (await residentsHumanList(s.sql, 20)).sides.find((a) => a.side === "w")!;
  const near = (x: typeof asked) => x.plies.find((p) => p.ply === drawn)!.near.join(" ");
  expect(near(now)).not.toBe(near(asked));
  await residentHuman(s.sql, { game: id, side: "w", level: asked.level, prices: Object.fromEntries(asked.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) }, due);
  console.log("F7 kept for the corrected ply:", JSON.stringify((await sides(s.sql, id)).w.h.v[drawn]));
  expect((await sides(s.sql, id)).w.h.v[drawn]).toBeUndefined();
});

it("OK: the index, made twice on a filled table, and the list read along it; the queries one game adds", async () => {
  const s = await setup();
  await s.sql.run("DROP INDEX ranked_1v1_games_spot");
  const id = await s.settle(line(60), T0);
  await ensureSchema(s.sql);
  await s.sql.run("CREATE INDEX IF NOT EXISTS ranked_1v1_games_spot ON ranked_1v1_games (ended_at) WHERE fair_at IS NOT NULL AND judged IS NOT NULL");
  await s.sql.run("CREATE INDEX IF NOT EXISTS ranked_1v1_games_spot ON ranked_1v1_games (ended_at) WHERE fair_at IS NOT NULL AND judged IS NOT NULL");
  const plan = await s.sql.all<{ detail: string }>("EXPLAIN QUERY PLAN SELECT id FROM ranked_1v1_games INDEXED BY ranked_1v1_games_spot WHERE fair_at IS NOT NULL AND judged IS NOT NULL ORDER BY ended_at LIMIT 100");
  console.log("OK plan:", plan.map((p) => p.detail).join("; "), "| judged bytes:", (await row(s.sql, id))!.judged!.length, "| checked bytes:", (await row(s.sql, id))!.checked.length);
  await price(s.sql, due);
  const c = counted(s.sql);
  const { games } = await residentsJudgeList(c.sql, 3, due);
  const list = c.used();
  await residentJudging(c.sql, { game: id, reports: reports(games[0]!.moves, PERSON, games[0]!.plies), version: { engine: duelJudgeVersion() } }, due);
  const posted = c.used() - list;
  const idle = counted(s.sql);
  await residentsJudgeList(idle.sql, 3, due);
  console.log(`OK queries: the list ${list}, the post ${posted}, an idle list ${idle.used()}`);
  expect((await row(s.sql, id))!.judged).toBeNull();
  expect(plan.some((p) => p.detail.includes("TEMP B-TREE"))).toBe(false);
});

it("F8: our numbers landing while a side that failed once is priced again never leave the corrected ply unlisted", async () => {
  const stuck: number[] = [];
  for (let seed = 0; seed < 40; seed++) {
    const s = await setup();
    const id = await s.settle(line(50), T0);
    for (const a of (await residentsHumanList(s.sql, 20)).sides) {
      const fine = { prices: Object.fromEntries(a.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) };
      await residentHuman(s.sql, { game: a.game, side: a.side, level: a.level, ...(a.side === "w" ? { failed: true } : fine) }, due);
    }
    const ask = (await residentsHumanList(s.sql, 20)).sides[0]!;
    const { games } = await residentsJudgeList(s.sql, 20, due);
    const g = games[0]!;
    // (White's drawn plies differ; the rest is in already, so this post is the one that takes ours in.)
    await residentJudging(s.sql, { game: id, reports: reports(g.moves, ENGINE, g.plies), version: { engine: duelJudgeVersion() } }, due);
    const rest = (await residentsJudgeList(s.sql, 20, due)).games[0]!;
    await inOrder(s.sql, mulberry32(seed), [
      (q: Sql) => residentHuman(q, { game: id, side: "w", level: ask.level, prices: Object.fromEntries(ask.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) }, due),
      (q: Sql) => residentJudging(q, { game: id, reports: reports(rest.moves, ENGINE, rest.plies), version: { engine: duelJudgeVersion() } }, due),
    ]);
    await residentsJudgeList(s.sql, 20, due);
    const { w } = await sides(s.sql, id);
    const open = w.m.filter((p: unknown[]) => !w.h?.v[String(p[0])]).length;
    if (open && (await row(s.sql, id))!.human_wait === 0) stuck.push(seed);
  }
  console.log("F8 orders that leave unpriced plies on no list:", stuck.length, "of 40");
  expect(stuck).toEqual([]);
});

it("OK: the index on a filled table (20,000 games), and made again", async () => {
  const s = await setup();
  const id = await s.settle(line(60), T0);
  await ours(s.sql, PERSON, due);
  await s.sql.run("DROP INDEX ranked_1v1_games_spot");
  const src = (await s.sql.first<Record<string, unknown>>("SELECT * FROM ranked_1v1_games WHERE id = ?", id))!;
  const cols = Object.keys(src);
  await s.sql.run(`INSERT INTO ranked_1v1_games (${cols.join(", ")}) WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 20000) SELECT ${cols.map((c) => (c === "id" ? "'X' || n.i" : c === "ended_at" ? "g.ended_at + n.i" : `g.${c}`)).join(", ")} FROM n, ranked_1v1_games g WHERE g.id = ?`, id);
  const make = "CREATE INDEX IF NOT EXISTS ranked_1v1_games_spot ON ranked_1v1_games (ended_at) WHERE fair_at IS NOT NULL AND judged IS NOT NULL";
  const t = performance.now();
  await s.sql.run(make);
  const first = performance.now() - t;
  await s.sql.run(make);
  console.log(`OK 20,000 games: made in ${Math.round(first)} ms, again in ${Math.round(performance.now() - t - first)} ms`);
  expect((await residentsJudgeList(s.sql, 3, due)).games).toEqual([]);
});

it("D1: a game that differed is corrected once, whole, and priced again once (never in two rounds)", async () => {
  const s = await setup();
  const id = await s.settle(line(70), T0);
  await price(s.sql, due);
  let rounds = 0;
  let last = (await row(s.sql, id))!.checked;
  for (let i = 0; i < 8; i++) {
    const { games } = await residentsJudgeList(s.sql, 3, due);
    for (const g of games) await residentJudging(s.sql, { game: g.game, reports: reports(g.moves, { w: shifted, b: shifted }, g.plies), version: { engine: duelJudgeVersion() } }, due);
    const r = (await row(s.sql, id))!;
    if (r.checked !== last) rounds++;
    if (r.human_wait) expect(r.judged).toBeNull();
    await price(s.sql, due);
    last = (await row(s.sql, id))!.checked;
  }
  console.log("D1 corrections written:", rounds);
  expect(rounds).toBe(1);
  expect(await row(s.sql, id)).toMatchObject({ judged: null, human_wait: 0 });
});

it("D2: two sides' prices, the list's own repair, a deep check's request and our numbers, in any order: once the lists are read again nothing is lost or stuck", async () => {
  const bad: string[] = [];
  const seen = { failed: 0, later: 0 };
  for (let seed = 0; seed < 60; seed++) {
    const s = await setup();
    const id = await s.settle(line(71), T0);
    const first = (await residentsHumanList(s.sql, 20)).sides;
    // (A third of the orders each: nothing priced yet, one side priced, one side failed once.)
    if (seed % 3) await residentHuman(s.sql, { game: id, side: first[0]!.side, level: first[0]!.level, ...(seed % 3 === 1 ? { prices: Object.fromEntries(first[0]!.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) } : { failed: true }) }, due);
    const g = (await residentsJudgeList(s.sql, 20, due)).games[0]!;
    const say = (q: Sql, plies: number[]) => residentJudging(q, { game: id, reports: reports(g.moves, ENGINE, plies), version: { engine: duelJudgeVersion() } }, due);
    await say(s.sql, g.plies);
    const rest = (await residentsJudgeList(s.sql, 20, due)).games[0]!;
    const asks = (await residentsHumanList(s.sql, 20)).sides;
    const outs = await inOrder(s.sql, mulberry32(seed), [
      (q: Sql) => say(q, rest.plies),
      ...asks.map((a) => (q: Sql) => residentHuman(q, { game: id, side: a.side, level: a.level, prices: Object.fromEntries(a.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) }, due)),
      (q: Sql) => residentsHumanList(q, 20),
      (q: Sql) => eventDeepCheck(q, [id], s.people[0]!.id),
      (q: Sql) => residentsJudgeList(q, 20, due),
    ]);
    if (outs.some((o) => typeof o === "string" && o.startsWith("threw"))) bad.push(`${seed}: ${outs.join()}`);
    if ((await row(s.sql, id))!.judged) seen.later++;
    for (let i = 0; i < 4; i++) {
      await price(s.sql, due);
      await residentsJudgeList(s.sql, 20, due);
    }
    await price(s.sql, due);
    const r = (await row(s.sql, id))!;
    const c = JSON.parse(r.checked);
    const open = ["w", "b"].flatMap((k) => c[k].m.filter((p: unknown[]) => !c[k].h?.v[String(p[0])]));
    if (r.judged !== null || r.human_wait !== 0 || open.length || c.w.n.agreed !== 0 || c.w.cup !== 1 || !c.w.want) bad.push(`${seed}: ${JSON.stringify({ judged: !!r.judged, wait: r.human_wait, open: open.length, n: c.w.n, cup: c.w.cup, want: c.w.want })}`);
  }
  console.log("D2 taken in later:", seen.later, "of 60; wrong:", bad.length, bad.slice(0, 3));
  expect(bad).toEqual([]);
});

it("D3: one failed post for a game's rest doesn't hold up every other game's rest for 10 minutes (real engine)", async () => {
  const s = await setup();
  const ids = [];
  for (let i = 0; i < 3; i++) ids.push(await s.settle(line(30 + i, 14), T0 + i * MIN, PERSON, s.people[2 * i], s.people[2 * i + 1]));
  await price(s.sql, due);
  let stop = false;
  let posts = 0;
  const inner = apiOf(s.sql, due) as { request: (m: string, p: string, o?: { body?: { game?: string } }) => Promise<unknown> };
  // (The oldest game's second post, its rest, gets a 500 once: a deploy, or the database busy.)
  const api = { request: async (m: string, p: string, o: { body?: { game?: string } } = {}) => (m === "POST" && o.body?.game === ids[0] && ++posts === 2 ? { status: 500, body: null } : inner.request(m, p, o)) } as never;
  const loop = judgeLoop(api, { ...world, stopping: () => stop }, 0, 1, 50);
  await taken(s.sql, ids.slice(1), 25_000);
  stop = true;
  await loop;
  const waiting = [];
  for (const id of ids) waiting.push((await row(s.sql, id))!.judged !== null);
  console.log("D3 still waiting at the end:", JSON.stringify(waiting));
  expect(waiting.slice(1)).toEqual([false, false]);
});

it("D4: late numbers for plies nobody scored keep their place among the first prices", async () => {
  const s = await setup();
  const [ann, bob] = s.people;
  const moves = line(72);
  const id = await s.play(moves, T0);
  const { "8": _gone, ...short } = reports(moves, PERSON);
  for (const u of [ann!, bob!]) await acceptJudging(s.sql, u, { game: id, reports: short, version: { app: "t", engine: duelJudgeVersion() } }, T0 + MIN);
  const day = T0 + 25 * 60 * MIN;
  await duelRun(s.sql, day);
  await price(s.sql, day);
  await residentJudging(s.sql, { game: id, reports: reports(moves, PERSON, [8]), version: { engine: duelJudgeVersion() } }, day);
  const wrote = (await row(s.sql, id))!.human_wait;
  await residentsHumanList(s.sql, 20);
  console.log("D4 place as written, then as the list puts it:", wrote, (await row(s.sql, id))!.human_wait);
  expect((await row(s.sql, id))!.human_wait).toBe(1);
});
