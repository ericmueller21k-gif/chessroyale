/**
 * Ops review probe 1 (review/fable-ops): what the hot paths cost D1. Read-only on the code under review: it imports it and measures.
 *
 * Run from a checkout of main: copy this file to packages/server/test/, then
 *   npx vitest run packages/server/test/ops-review-d1.probe.test.ts
 * It prints its numbers (console.log) and fails on nothing but a crash: the numbers are the result.
 *
 * What it measures, on node:sqlite standing in for D1 (same engine, so query plans are D1's; times are a laptop's, D1's are slower):
 *   A. statements and round trips: a schema run (cold, and current), a first visit's /api/me, a returning /api/me,
 *      one player's result of a public 50 v 50 (so a 100-player match's end);
 *   B. EXPLAIN QUERY PLAN of the queries that run on a timer or on a page everyone opens;
 *   C. the time of those queries on a year-one database (USERS accounts, RESULTS result rows; set with env PROBE_USERS / PROBE_RESULTS);
 *   D. what one finished 50 v 50 adds to the database (bytes and rows a result, kept for good and for 3 days), its D1 work averaged
 *      over a player's first five games of a day, and so the days until D1's 10 GB.
 */
import { describe, it, vi } from "vitest";
import { createRequire } from "node:module";
import { CROWD_CUTS } from "@chessroyale/core";
import { createGuest, ensureSchema, profile, publicProfile, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { gamesPlayed, typicalWait } from "../src/live.ts";
import { newLobbyRecord, type LobbyRecord, type PendingResult } from "../src/lobby.ts";

vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { writeResult, type SaveContext } from "../src/lobby-do.ts";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");

/** An in-memory database that counts: round trips (what a Worker waits on) and statements (what D1 runs). */
function countingDb() {
  const db = new DatabaseSync(":memory:");
  const n = { trips: 0, statements: 0, writes: 0, log: [] as string[] };
  const isWrite = (q: string) => /^\s*(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|REPLACE)/i.test(q);
  const note = (q: string) => {
    n.statements++;
    if (isWrite(q)) n.writes++;
    n.log.push(q.replace(/\s+/g, " ").slice(0, 70));
  };
  const sql: Sql = {
    async run(q, ...p) {
      n.trips++;
      note(q);
      db.prepare(q).run(...(p as never[]));
    },
    async first(q, ...p) {
      n.trips++;
      note(q);
      return (db.prepare(q).get(...(p as never[])) ?? null) as never;
    },
    async all(q, ...p) {
      n.trips++;
      note(q);
      return db.prepare(q).all(...(p as never[])) as never;
    },
    async batch(statements) {
      n.trips++;
      db.exec("BEGIN");
      try {
        for (const s of statements) {
          note(s.sql);
          db.prepare(s.sql).run(...(s.params as never[]));
        }
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
  const reset = () => Object.assign(n, { trips: 0, statements: 0, writes: 0, log: [] });
  return { db, sql, n, reset };
}

const say = (line: string) => console.log(`[probe] ${line}`);

describe("ops review probe: D1 on the hot paths", () => {
  it("A. statements per request", async () => {
    const { sql, n, reset } = countingDb();
    await ensureSchema(sql, {});
    say(`schema run on an empty database: ${n.trips} round trips, ${n.statements} statements (${n.writes} DDL/writes), one transaction of ${n.statements - 3} or so`);
    reset();
    await ensureSchema(sql, {});
    say(`schema run on a current database (every new isolate and every Durable Object's first D1 use): ${n.trips} round trip(s), ${n.statements} statement(s)`);

    reset();
    const g = await createGuest(sql, Date.now(), "Probe");
    await profile(sql, g.user);
    say(`first visit's GET /api/me (createGuest + profile), not counting the ban gate and schema read: ${n.trips} round trips, ${n.statements} statements, ${n.writes} writes`);
    reset();
    await profile(sql, g.user);
    say(`a returning player's GET /api/me (profile): ${n.trips} round trips, ${n.statements} statements, ${n.writes} writes`);

    // One player's result of a public 50 v 50, rewards on (the fixture of lobby-do-mode-ranks.test.ts, with XP and quests not paused).
    const acct = async (name: string) => (await signInWithIdentity(sql, (await createGuest(sql, Date.now(), name)).user, "email", `${name.toLowerCase()}@example.com`, {}, Date.now())).id;
    const [ann, bo] = [await acct("Ann"), await acct("Bo")];
    const w = (perMove: number) => [{ after: CROWD_CUTS[0]!.after, perMove, moves: 14 }, { after: null, perMove, moves: 60 }];
    const rec: LobbyRecord = {
      ...newLobbyRecord("CRWDS", Date.now() - 900_000, { mode: "crowd" } as LobbyRecord["overrides"]),
      auto: { fillAt: 1_000 },
      accounts: { p1: ann, p2: bo },
      modes: { p1: { rating: 1500, rd: 350, lastAt: null }, p2: { rating: 1500, rd: 350, lastAt: null } },
      placements: { p1: 1, p2: 2 },
      runner: { state: { players: [{ id: "p1", isBot: false, placement: 1, perMoveAt: w(0.5) }, { id: "p2", isBot: false, placement: 2, perMoveAt: w(1.5) }] } } as unknown as LobbyRecord["runner"],
    };
    const c = { sql, mode: "crowd", mail: null, signedInOnly: false, paused: false, off: [], modeRanks: true, penalties: true } as unknown as SaveContext;
    const pending = (playerId: string, userId: string, placement: number): PendingResult => ({
      playerId,
      userId,
      result: { playerId, placement, players: 100, team: "w", teamWon: placement === 1, avgScore: null, rating: null, brilliant: 0, bestMove: null, ranked: true, evalBar: null } as never,
      at: Date.now(),
      span: { moves: 30, ms: 600_000 },
      opponents: [],
      battle: null,
    });
    reset();
    await writeResult(c, rec, pending("p1", ann, 1));
    const one = { ...n };
    say(`one player's result of a public 50 v 50 (writeResult, no fair-play moves, rewards on): ${one.trips} round trips, ${one.statements} statements, ${one.writes} writes`);
    say(`  so a 100-person match's end: about ${one.trips * 100} sequential round trips, ${one.writes * 100} write statements (perWake 20: ${one.trips * 20} per wake)`);
    say(`  at 10,000 people in 50 v 50 (100 matches ending per ~15 min): about ${Math.round((one.statements * 10_000) / 900)} statements/s, ${Math.round((one.writes * 10_000) / 900)} writes/s on the one database, results alone`);
    for (const q of one.log) say(`    ${q}`);
  });

  it("B and C. query plans and times on a year-one database", async () => {
    const USERS = Number(process.env.PROBE_USERS ?? 300_000);
    const RESULTS = Number(process.env.PROBE_RESULTS ?? 3_000_000);
    const { db, sql } = countingDb();
    await ensureSchema(sql, {});
    const now = Date.now();
    const DAY = 86_400_000;
    db.exec("BEGIN");
    const u = db.prepare("INSERT INTO users (id, name, created_at, last_seen, rating) VALUES (?, ?, ?, ?, ?)");
    for (let i = 0; i < USERS; i++) u.run(`u${i}`, `Player${i}`, now - 200 * DAY, now - (i % 90) * DAY, i % 3 === 0 ? null : 800 + (i % 1600));
    // (Result rows spread over 120 days; a tenth solo, the rest online in 100-person lobbies.)
    const r = db.prepare("INSERT INTO results (user_id, mode, online, placement, players, played_at, lobby) VALUES (?, ?, ?, ?, ?, ?, ?)");
    for (let i = 0; i < RESULTS; i++) {
      const solo = i % 10 === 0;
      r.run(`u${i % USERS}`, solo ? "boss" : "crowd", solo ? 0 : 1, 1 + (i % 100), 100, now - Math.floor((i / RESULTS) * 120 * DAY), solo ? null : `L${Math.floor(i / 100)}`);
    }
    db.exec("COMMIT");
    say(`database: ${USERS} users, ${RESULTS} results (${(Number((db.prepare("SELECT page_count * page_size AS b FROM pragma_page_count(), pragma_page_size()").get() as { b: number }).b) / 1e9).toFixed(2)} GB)`);

    const plan = (label: string, q: string, ...p: unknown[]) => {
      const rows = db.prepare(`EXPLAIN QUERY PLAN ${q}`).all(...(p as never[])) as { detail: string }[];
      const scans = rows.filter((x) => /^SCAN /.test(x.detail)).map((x) => x.detail);
      say(`plan: ${label}: ${scans.length ? `FULL SCAN: ${scans.join("; ")}` : rows.map((x) => x.detail).join("; ")}`);
    };
    const since = now - DAY;
    plan("gamesPlayed, solo part (live hub, every 5 min)", "SELECT COUNT(*) FROM results WHERE played_at > ?1 AND (online = 0 OR lobby IS NULL)", since);
    plan("gamesPlayed, online part", "SELECT COUNT(DISTINCT mode || ':' || lobby) FROM results WHERE played_at > ?1 AND online = 1 AND lobby IS NOT NULL", since);
    plan("publicProfile: total rated players", "SELECT COUNT(*) AS n FROM users WHERE rating IS NOT NULL AND test IS NOT 1 AND closed_at IS NULL AND id NOT IN (SELECT user_id FROM fairplay_cases WHERE status = 'pool')");
    plan("publicProfile: players above", "SELECT COUNT(*) AS n FROM users WHERE rating > ? AND test IS NOT 1 AND closed_at IS NULL AND id NOT IN (SELECT user_id FROM fairplay_cases WHERE status = 'pool')", 1500);
    plan("the heartbeat's session read (presence.ts)", "SELECT s.user_id, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND u.closed_at IS NULL", "x");
    plan("the ban gate's read", "SELECT s.user_id, s.expires_at, c.status FROM sessions s LEFT JOIN fairplay_cases c ON c.user_id = s.user_id WHERE s.token_hash = ?", "x");
    plan("the hub's restart seed", "SELECT id, last_seen FROM users WHERE last_seen > ?", now - 60_000);

    const time = async (label: string, run: () => Promise<unknown>) => {
      const t = performance.now();
      const v = await run();
      say(`time: ${label}: ${(performance.now() - t).toFixed(0)} ms${typeof v === "number" ? ` (answer ${v})` : ""}`);
    };
    await time("gamesPlayed (awaited inside LiveHub.counts every 5 minutes)", () => gamesPlayed(sql, since));
    await time("typicalWait", () => typicalWait(sql, "crowd", now));
    await time("publicProfile of a rated player (GET /api/profile/ID)", async () => void (await publicProfile(sql, "u1", now)));
    await time("profile of a returning player with their share of results (GET /api/me)", async () => void (await profile(sql, { id: "u1", name: "Player1", icon: null, email: null, created_at: now } as never)));
    // (One heavy player: 5,000 results of their own.)
    db.exec("BEGIN");
    for (let i = 0; i < 5000; i++) r.run("u2", "crowd", 1, 1, 100, now - i * 60_000, `H${i}`);
    db.exec("COMMIT");
    await time("profile of a player with 5,000 results (GET /api/me reads them all, no LIMIT)", async () => void (await profile(sql, { id: "u2", name: "Player2", icon: null, email: null, created_at: now } as never)));
  }, 600_000);
  it("D. what one finished game adds to the database (nothing prunes results or the ledger; D1 stops at 10 GB)", async () => {
    const PLAYERS = 100;
    const GAMES = 5;
    /** GAMES 100-person 50 v 50s written for the same 100 accounts; with or without each player's 40 judged picks (fair play's row). */
    async function run(withFair: boolean) {
      const { db, sql, n, reset } = countingDb();
      await ensureSchema(sql, {});
      const size = () => Number((db.prepare("SELECT page_count * page_size AS b FROM pragma_page_count(), pragma_page_size()").get() as { b: number }).b);
      const rows = () => Object.fromEntries((db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((t) => [t.name, Number((db.prepare(`SELECT COUNT(*) AS n FROM ${t.name}`).get() as { n: number }).n)]));
      const now = Date.now();
      const ids: string[] = [];
      for (let i = 0; i < PLAYERS; i++) ids.push((await signInWithIdentity(sql, (await createGuest(sql, now, `P${i}`)).user, "email", `p${i}@example.com`, {}, now)).id);
      const fairMoves = Array.from({ length: 40 }, (_, k) => ({ ply: k * 2, fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", move: k % 5 ? "f1c4" : "f1b5", best: "f1b5", loss: k % 5 ? 0.15 + (k % 4) / 10 : 0, bestExp: 0.55, near: 3, gap: 0.02, crowd: 49, crowdFound: 20, picks: { f1b5: 20, f1c4: 15, d2d4: 9 }, thinkMs: 4000 + k * 300, away: 0 }));
      const w = (perMove: number) => [{ after: CROWD_CUTS[0]!.after, perMove, moves: 14 }, { after: null, perMove, moves: 60 }];
      const c = { sql, mode: "crowd", mail: null, signedInOnly: false, paused: false, off: [], modeRanks: true, penalties: true } as unknown as SaveContext;
      const pid = (i: number) => `p${i + 1}`;
      const before = { bytes: size(), rows: rows() };
      reset();
      for (let g = 0; g < GAMES; g++) {
        const rec = {
          ...newLobbyRecord(`G${g}AAA`.slice(0, 5), now - 900_000 + g * 1000, { mode: "crowd" } as LobbyRecord["overrides"]),
          auto: { fillAt: 1_000 },
          accounts: Object.fromEntries(ids.map((id, i) => [pid(i), id])),
          modes: Object.fromEntries(ids.map((_, i) => [pid(i), { rating: 1500, rd: 350, lastAt: null }])),
          placements: Object.fromEntries(ids.map((_, i) => [pid(i), i + 1])),
          ...(withFair ? { fair: Object.fromEntries(ids.map((_, i) => [pid(i), fairMoves])) } : {}),
          runner: { state: { players: ids.map((_, i) => ({ id: pid(i), isBot: false, placement: i + 1, perMoveAt: w(0.5 + i / 100) })) } } as unknown as LobbyRecord["runner"],
        } as LobbyRecord;
        for (let i = 0; i < PLAYERS; i++) {
          await writeResult(c, rec, {
            playerId: pid(i),
            userId: ids[i]!,
            result: { playerId: pid(i), placement: i + 1, players: 100, team: i % 2 ? "b" : "w", teamWon: i % 2 === 0, avgScore: null, rating: null, brilliant: 0, bestMove: null, ranked: true, evalBar: null } as never,
            at: now + g * 1000,
            span: { moves: 30, ms: 600_000 },
            opponents: [],
            battle: null,
          });
        }
      }
      const results = GAMES * PLAYERS;
      const after = { bytes: size(), rows: rows() };
      const grew = Object.entries(after.rows).map(([t, n]) => [t, (n - (before.rows[t] ?? 0)) / results] as const).filter(([, d]) => d > 0).sort((a, b) => b[1] - a[1]);
      const picks = withFair ? Number((db.prepare("SELECT SUM(LENGTH(moves)) AS b FROM fairplay_matches").get() as { b: number }).b) / results : 0;
      return { per: (after.bytes - before.bytes) / results, grew, picks, calls: n.trips / results, statements: n.statements / results, writes: n.writes / results };
    }
    const plain = await run(false);
    const fair = await run(true);
    say(`a result of a 100-person 50 v 50, fair play's part aside (each player's first ${GAMES} games of a day): ${(plain.per / 1024).toFixed(2)} KB of database, kept for good`);
    say(`  D1 work a result, averaged over those games: ${plain.calls.toFixed(1)} calls, ${plain.statements.toFixed(1)} statements, ${plain.writes.toFixed(1)} writes without fair play's part; ${fair.calls.toFixed(1)} calls, ${fair.statements.toFixed(1)} statements, ${fair.writes.toFixed(1)} writes with it`);
    for (const online of [1000, 10_000]) say(`  ${online} people in 50 v 50 (a match about 15 minutes): ${Math.round((fair.statements * online) / 900)} statements/s and ${Math.round((fair.writes * online) / 900)} writes/s on the one database, for results alone`);
    say(`  rows a result: ${plain.grew.map(([t, d]) => `${t} ${d.toFixed(2)}`).join(", ")}`);
    say(`a result's judged picks in fairplay_matches.moves (40 picks): ${(fair.picks / 1024).toFixed(1)} KB, kept 3 days unflagged, 30 flagged, then nulled (the pages are reused, the file never shrinks)`);
    for (const online of [1000, 10_000]) {
      // (Everyone in 50 v 50 around the clock is the ceiling: 96 matches a seat a day. A busy six hours a day is a quarter of it.)
      const perDay = ((online / 100) * 96 * 100) / 4;
      const window = fair.picks * perDay * 3;
      say(`  ${online} people in 50 v 50 six hours a day: ${perDay.toLocaleString("en-US")} results a day -> ${((plain.per * perDay) / 1e9).toFixed(2)} GB a day kept for good, plus a standing ${(window / 1e9).toFixed(2)} GB of 3-day picks: D1's 10 GB in about ${Math.max(0, (10e9 - window) / (plain.per * perDay)).toFixed(0)} days`);
    }
  }, 600_000);
});
