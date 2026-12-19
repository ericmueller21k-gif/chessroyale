import { afterEach, describe, expect, it, vi } from "vitest";
import { BOSS_POWERS, MATCH_SAVE, RECLUSE_CHILD, RECLUSE_ONLINE, RECLUSE_PHASE2, RECLUSE_STATS, childTop, maiaTopRating } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { handleOpsAdmin } from "../src/ops-admin.ts";
import { newLobbyRecord } from "../src/lobby.ts";
import {
  bandName,
  bandOf,
  fightDays,
  fightRow,
  fightStrength,
  fightSums,
  fightTables,
  fightsView,
  pct,
  strengthLabel,
  writeFight,
  type FightEndIn,
  type FightRow,
  type FightStart,
} from "../src/recluse-stats.ts";
import { opsStats } from "../src/ops.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the lobby's Durable Object imports it. The ops page's health
// section reads its day: none here.)
vi.mock("../src/engine.ts", () => ({
  SERVER_RECHECK_NODES: 2_000_000,
  serverRecheck: async () => null,
  serverScoreAt: async () => null,
  warmEngine: async () => false,
  engineHealth: async () => ({ on: false, searches: 0, cap: 0, lastOk: null, lastFail: null, recluse: { searches: 0, noResults: 0, noResultsYesterday: 0 }, referee: { searches: 0 } }),
}));
const { writeRecluseRow } = await import("../src/lobby-do.ts");

/**
 * The Hidden Boss's measuring stick (Eric, Dec 13; recluse-stats.ts): each online fight's row (its shape, from how the fight ended), its
 * keyed write, and the admins' totals by rating band (the SQL's sums, then the rates). The lobby's side (the row a real fight makes,
 * written by its Durable Object) is in recluse-online.test.ts, "his measuring stick".
 */

const T0 = 1_800_000_000_000;
const DAY = 86_400_000;
const CHILD = fightStrength(2650, true);

const start = (o: Partial<FightStart> = {}): FightStart => ({
  at: T0,
  people: [
    { player: "p1", account: "u1", rating: 1500 },
    { player: "p2", account: "u2", rating: 1700 },
    { player: "p3", account: null, rating: null },
  ],
  bots: 1,
  strength: CHILD,
  ...o,
});

/** A fight's end: by default, beaten in phase 2 on every board (p1, p2 and the bots b1, b2 on the boards). */
const end = (o: Partial<FightEndIn> = {}): FightEndIn => ({
  code: "ABCDE",
  start: start({ childPlies: 31 }),
  endedAt: T0 + 20 * 60_000,
  kind: "room",
  test: false,
  form: "adult",
  result: "crowd",
  timedOut: false,
  movesOut: false,
  noResult: false,
  plies: 52,
  phase2: {
    boards: [
      { player: "p1", result: { winner: "crowd", how: "mate" }, hearts: 6, plies: 41 },
      { player: "p2", result: { winner: "crowd", how: "mate" }, hearts: 8, plies: 33 },
      { player: "b1", result: { winner: "crowd", how: "mate" }, hearts: 5, plies: 29 },
      { player: "b2", result: { winner: "crowd", how: "time" }, hearts: 8, plies: 47 },
    ],
    noResult: false,
    beaten: true,
  },
  ...o,
});

describe("a fight's row (fightRow)", () => {
  it("beaten on every board: the team's size and average rating at the start, his settings, how far it got, each board's seat and result", () => {
    const row = fightRow(end());
    const { strength, detail, ...rest } = row;
    expect(rest).toEqual({
      id: `ABCDE:${T0}`,
      at: T0,
      endedAt: T0 + 20 * 60_000,
      kind: "room",
      test: false,
      people: 3,
      bots: 1,
      // (Two of the three people rated: their average, 1600; the one without a rating and the bot left out.)
      rated: 2,
      avgRating: 1600,
      childBeaten: 1,
      manBeaten: 1,
      boardsWon: 4,
      // (The people's boards only: p1 lost 2 of 8; the bots' hearts aren't the players'.)
      heartsLost: 2,
      outcome: "won",
      how: "boards",
      // (Only the people with an account; the seat is their place in the fight's people at its start.)
      fighters: [
        { seat: 0, account: "u1", rating: 1500 },
        { seat: 1, account: "u2", rating: 1700 },
      ],
    });
    expect(JSON.parse(strength)).toEqual(CHILD);
    expect(JSON.parse(detail)).toEqual({
      child: 31,
      man: 52,
      boards: [
        { seat: 0, result: "won", how: "mate", hearts: 6, plies: 41 },
        { seat: 1, result: "won", how: "mate", hearts: 8, plies: 33 },
        { seat: null, result: "won", how: "mate", hearts: 5, plies: 29 },
        { seat: null, result: "won", how: "time", hearts: 8, plies: 47 },
      ],
    });
  });

  it("his settings in force: the child's Maia ramp, the man's Maia and level and bullet clock, phase 2's preset and its nodes and window", () => {
    expect(CHILD).toEqual({
      child: { start: RECLUSE_CHILD.startRating, step: RECLUSE_CHILD.stepRating, everyPlies: RECLUSE_CHILD.everyPlies, top: childTop() },
      man: { maia: maiaTopRating(), elo: 2650, bulletBank: BOSS_POWERS.bulletBankSeconds, bulletIncrement: BOSS_POWERS.bulletIncrementSeconds },
      phase2: {
        preset: RECLUSE_ONLINE.strength,
        nodes: RECLUSE_ONLINE.strengths[RECLUSE_ONLINE.strength].nodes,
        windowCp: RECLUSE_ONLINE.strengths[RECLUSE_ONLINE.strength].windowCp,
        hearts: RECLUSE_PHASE2.hearts,
        bankSeconds: RECLUSE_PHASE2.bankSeconds,
        slowMoveSeconds: RECLUSE_PHASE2.slowMoveSeconds,
      },
    });
    expect(fightStrength(2650, false).child).toBeNull();
    const p2 = RECLUSE_ONLINE.strengths[RECLUSE_ONLINE.strength];
    expect(strengthLabel(CHILD)).toBe(
      `Child: Maia ${RECLUSE_CHILD.startRating}, +${RECLUSE_CHILD.stepRating} every ${RECLUSE_CHILD.everyPlies} moves, up to ${childTop()} · ` +
        `Man: Maia ${maiaTopRating()} (level 2650), bullet ${BOSS_POWERS.bulletBankSeconds} s + ${BOSS_POWERS.bulletIncrementSeconds} s · ` +
        `Phase 2: ${RECLUSE_ONLINE.strength} (${p2.nodes.toLocaleString("en-US")} nodes, ${p2.windowCp} cp), ${RECLUSE_PHASE2.hearts} hearts, ${RECLUSE_PHASE2.bankSeconds / 60} min, ${RECLUSE_PHASE2.slowMoveSeconds} s a move`,
    );
    expect(strengthLabel({ ...CHILD, child: null })).toMatch(/^No child form · Man: /);
    // (A row from an older shape of the settings: its raw JSON, never a broken page. The review of #1414, N2.)
    expect(strengthLabel({ child: null } as unknown as typeof CHILD, '{"child":null}')).toBe('Settings: {"child":null}');
    expect(strengthLabel(null, "{bad")).toBe("Settings: {bad");
  });

  it("lost on the boards: a board lost, however many won; a person who left keeps their seat on the board a bot played on", () => {
    const e = end();
    e.phase2!.beaten = false;
    e.phase2!.boards[0] = { player: "p1", result: { winner: "boss", how: "slow" }, hearts: 0, plies: 18 };
    const row = fightRow(e);
    expect([row.outcome, row.how, row.boardsWon, row.heartsLost, row.manBeaten]).toEqual(["lost", "boards", 3, 8, 1]);
    expect(JSON.parse(row.detail).boards[0]).toEqual({ seat: 0, result: "lost", how: "slow", hearts: 0, plies: 18 });
  });

  it("a person who left phase 2: the bot the lobby handed their board to plays it under the person's seat, and their hearts count (the review of #1414, M1); everyone gone reads \"left\"", () => {
    const e = end({ start: start({ handed: { rb7: "p1" } }), left: true });
    e.phase2!.beaten = false;
    e.phase2!.boards[0] = { player: "rb7", result: { winner: "boss", how: "slow" }, hearts: 5, plies: 18 };
    const row = fightRow(e);
    expect(JSON.parse(row.detail).boards[0].seat).toBe(0);
    expect([row.outcome, row.how, row.heartsLost]).toEqual(["lost", "left", 3]);
    // (A bot's id the lobby never handed a board to: a bot's board, no seat.)
    e.start = start();
    expect(JSON.parse(fightRow(e).detail).boards[0].seat).toBeNull();
  });

  it("the moves run out with a winner (the engine's verdict at bossMaxMoves): \"moves\" either way (the review of #1414, L2)", () => {
    const p1 = (o: Partial<FightEndIn>) => {
      const r = fightRow(end({ phase2: null, start: start({ childPlies: 40 }), ...o }));
      return [r.outcome, r.how];
    };
    expect(p1({ form: "adult", result: "boss", movesOut: true })).toEqual(["lost", "moves"]);
    expect(p1({ form: "adult", result: "crowd", movesOut: true })).toEqual(["won", "moves"]);
    expect(p1({ form: "adult", result: "boss", timedOut: true, movesOut: true })).toEqual(["lost", "time"]);
  });

  it("phase 1's ends: the child's mate, the man on time, the moves run out, a draw, nobody left, no result, and the man beaten with no phase 2", () => {
    const p1 = (o: Partial<FightEndIn>) => {
      const r = fightRow(end({ phase2: null, start: start(), ...o }));
      return [r.childBeaten, r.manBeaten, r.boardsWon, r.heartsLost, r.outcome, r.how, JSON.parse(r.detail)];
    };
    // (He mated the child after 24 moves: the child stood, the man never met.)
    expect(p1({ form: "child", result: "boss", plies: 24 })).toEqual([0, 0, null, null, "lost", "mate", { child: 24, man: null, boards: null }]);
    expect(p1({ form: "adult", result: "boss", timedOut: true, plies: 30, start: start({ childPlies: 40 }) })).toEqual([1, 0, null, null, "lost", "time", { child: 40, man: 30, boards: null }]);
    expect(p1({ form: "adult", result: "draw", movesOut: true, start: start({ childPlies: 40 }) })[4]).toBe("draw");
    expect(p1({ form: "adult", result: "draw", movesOut: true, start: start({ childPlies: 40 }) })[5]).toBe("moves");
    expect(p1({ form: "child", result: "draw" }).slice(4, 6)).toEqual(["draw", "draw"]);
    expect(p1({ form: "child", result: null }).slice(0, 6)).toEqual([0, 0, null, null, "lost", "left"]);
    // (Everyone gone in the child's fall: his form fell, nobody went on.)
    expect(p1({ form: "child", result: "crowd" }).slice(0, 6)).toEqual([1, 0, null, null, "lost", "left"]);
    expect(p1({ form: "adult", result: null, noResult: true, start: start({ childPlies: 40 }) }).slice(0, 6)).toEqual([1, 0, null, null, "none", "none"]);
    expect(p1({ form: "adult", result: "crowd", start: start({ childPlies: 40 }) }).slice(0, 6)).toEqual([1, 1, null, null, "won", "mate"]);
    // (A fight with no child form: nothing to say about him.)
    expect(p1({ form: "adult", result: "boss", start: start({ strength: fightStrength(2650, false) }) }).slice(0, 2)).toEqual([null, 0]);
  });

  it("phase 2 with no result: none, whatever its boards", () => {
    const e = end();
    e.phase2!.noResult = true;
    e.phase2!.beaten = false;
    const row = fightRow(e);
    expect([row.outcome, row.how, row.manBeaten, row.boardsWon]).toEqual(["none", "none", 1, 4]);
  });

  it("nobody rated: no average; a test fight is marked", () => {
    const row = fightRow(end({ test: true, start: start({ people: [{ player: "p1", account: "u1", rating: null }] }) }));
    expect([row.rated, row.avgRating, row.test]).toEqual([0, null, true]);
  });
});

/** Two accounts (their ids) on a fresh database. */
async function db() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const make = async (name: string) => (await signInWithIdentity(sql, (await createGuest(sql, T0, name)).user, "email", `${name}@example.com`, {}, T0)).id;
  return { sql, d1, a: await make("ann"), b: await make("bo") };
}

const rowWith = (a: string, b: string, o: Partial<FightEndIn> = {}): FightRow => {
  const e = end(o);
  return fightRow({ ...e, start: { ...e.start, people: [{ player: "p1", account: a, rating: 1500 }, { player: "p2", account: b, rating: 1700 }, ...e.start.people.slice(2)] } });
};

describe("writing a fight (writeFight)", () => {
  it("one batch, keyed: a retry adds nothing; a person whose account is gone gets no row", async () => {
    const { sql, a, b } = await db();
    const row = rowWith(a, b);
    await writeFight(sql, row);
    await writeFight(sql, row);
    expect(await sql.all("SELECT id, kind, test, people, bots, rated, avg_rating, child_beaten, man_beaten, boards_won, hearts_lost, outcome, how FROM recluse_fights")).toEqual([
      { id: `ABCDE:${T0}`, kind: "room", test: 0, people: 3, bots: 1, rated: 2, avg_rating: 1600, child_beaten: 1, man_beaten: 1, boards_won: 4, hearts_lost: 2, outcome: "won", how: "boards" },
    ]);
    expect(await sql.all("SELECT seat, user_id, rating FROM recluse_fighters ORDER BY seat")).toEqual([
      { seat: 0, user_id: a, rating: 1500 },
      { seat: 1, user_id: b, rating: 1700 },
    ]);
    // (A fight whose second person deleted their account mid-fight: the fight and the first person only.)
    await writeFight(sql, rowWith(a, "gone", { start: start({ at: T0 + 1 }) }));
    expect(await sql.all("SELECT user_id FROM recluse_fighters WHERE fight = ?", `ABCDE:${T0 + 1}`)).toEqual([{ user_id: a }]);
  });
});

describe("a guest (Eric, Dec 14: nothing of a guest's is kept or carried)", () => {
  it("a guest in a fight gets no fighter row, and signing in to an account carries nothing", async () => {
    const { sql, a, b } = await db();
    const guest = (await createGuest(sql, T0, "g")).user;
    await writeFight(sql, rowWith(guest.id, b));
    expect(await sql.all("SELECT seat, user_id FROM recluse_fighters ORDER BY seat")).toEqual([{ seat: 1, user_id: b }]);
    const owner = await signInWithIdentity(sql, guest, "email", "ann@example.com", {}, T0 + 1);
    expect(owner?.id).toBe(a);
    expect(await sql.all("SELECT seat, user_id FROM recluse_fighters ORDER BY seat")).toEqual([{ seat: 1, user_id: b }]);
  });
});

describe("the lobby's write of it (lobby-do.ts writeRecluseRow)", () => {
  const saved = { ...MATCH_SAVE };
  afterEach(() => Object.assign(MATCH_SAVE as Record<string, number>, saved));

  it("written and taken out of the record; a failure kept to try again, until MATCH_SAVE.strictMinutes after its first: then dropped, counted", async () => {
    const { sql, a, b } = await db();
    const rec = newLobbyRecord("ABCDE", T0);
    expect(await writeRecluseRow(sql, rec, T0)).toEqual({ written: 0, failure: null });
    rec.recluseRow = rowWith(a, b);
    expect(await writeRecluseRow(sql, rec, T0)).toEqual({ written: 1, failure: null });
    expect(rec.recluseRow).toBeUndefined();
    expect(await sql.all("SELECT id FROM recluse_fights")).toHaveLength(1);
    // D1 down: kept, its first failure's time noted, the failure the wake's.
    const down: Sql = { ...sql, batch: async () => Promise.reject(new Error("D1 is down")) };
    rec.recluseRow = rowWith(a, b, { start: start({ at: T0 + 5 }) });
    const first = await writeRecluseRow(down, rec, T0 + 10);
    expect(String(first.failure)).toContain("D1 is down");
    expect(rec.recluseRow?.failedAt).toBe(T0 + 10);
    expect((await writeRecluseRow(down, rec, T0 + 10 + MATCH_SAVE.strictMinutes * 60_000 - 1)).failure).not.toBeNull();
    expect(rec.recluseRow).toBeDefined();
    opsStats(true);
    expect(await writeRecluseRow(down, rec, T0 + 10 + MATCH_SAVE.strictMinutes * 60_000)).toEqual({ written: 0, failure: null });
    expect(rec.recluseRow).toBeUndefined();
    expect(opsStats().calls["lobby.recluseRowDropped"]).toBe(1);
  });
});

describe("the admins' totals (fightSums, fightTables, fightsView)", () => {
  it("bands: the SQL's CASE and bandOf agree at every edge; their names", () => {
    const bands = RECLUSE_STATS.bands;
    expect(bandOf(null)).toBe(-1);
    expect(bandOf(bands[0]! - 1)).toBe(0);
    expect(bandOf(bands[0]!)).toBe(1);
    expect(bandOf(bands[bands.length - 1]!)).toBe(bands.length);
    expect(bandName(-1)).toBe("No rating");
    expect(bandName(0)).toBe(`Under ${bands[0]}`);
    expect(bandName(1)).toBe(`${bands[0]} to ${bands[1]! - 1}`);
    expect(bandName(bands.length)).toBe(`${bands[bands.length - 1]} and up`);
  });

  it("added up in SQL by setting and band (tests and fights before the window left out), then each band's rates; the newest setting first", async () => {
    const { sql, a, b } = await db();
    const fight = (at: number, rating: number | null, o: Partial<FightEndIn> = {}) =>
      writeFight(sql, fightRow({ ...end(o), start: { ...start({ ...(o.form === "child" ? {} : { childPlies: 30 }), ...o.start }), at, people: [{ player: "p1", account: a, rating }, { player: "p2", account: b, rating }] } }));
    const now = T0 + 40 * DAY;
    // In the 1400 band: beaten on every board; lost on the boards (3 of 4, 2 hearts of p1's); the child stood (no phase 2).
    await fight(now - 1 * DAY, 1450);
    const lost = end();
    lost.phase2!.beaten = false;
    lost.phase2!.boards[1] = { player: "p2", result: { winner: "boss", how: "slow" }, hearts: 0, plies: 9 };
    await fight(now - 2 * DAY, 1500, { phase2: lost.phase2 });
    await fight(now - 3 * DAY, 1599, { phase2: null, form: "child", result: "boss" });
    // At its edge, the 1600 band: phase 2's no result (it reached phase 2, undecided).
    const none = end();
    none.phase2!.noResult = true;
    await fight(now - 4 * DAY, 1600, { phase2: none.phase2 });
    // No rating; a test fight; one before the window: none of it in the 1400 or 1600 bands.
    await fight(now - 5 * DAY, null, { phase2: null, form: "adult", result: "boss" });
    await fight(now - 1 * DAY + 1, 1450, { test: true });
    await fight(now - 31 * DAY, 1450);
    // An older setting (the child's ramp before Dec 13: every 4 moves), its own table.
    const old = { ...CHILD, child: { ...CHILD.child!, everyPlies: 4 } };
    await fight(now - 6 * DAY, 1450, { start: { ...start(), strength: old } });

    const sums = await fightSums(sql, now - RECLUSE_STATS.days * DAY);
    expect(sums).toHaveLength(4);
    const tables = fightTables(sums);
    expect(tables.map((t) => t.strength)).toEqual([CHILD, old]);
    const [cur] = tables;
    expect(cur!.bands.map((l) => l.name)).toEqual(["1400 to 1599", "1600 to 1799", "No rating"]);
    expect(cur!.bands[0]).toEqual({
      name: "1400 to 1599",
      fights: 3,
      // (Each rated person once: two a fight at 1450, 1500 and 1599.)
      avgRating: Math.round((2 * 1450 + 2 * 1500 + 2 * 1599) / 6),
      childBeaten: { n: 2, of: 3 },
      manBeaten: { n: 2, of: 3 },
      phase2Won: { n: 1, of: 2 },
      // (Of the two decided phase 2 fights: 4 and 3 boards; p1's 2 hearts in each, and p2's 8 in the lost one.)
      boardsWon: 3.5,
      heartsLost: 6,
      won: { n: 1, of: 3 },
      noResult: 0,
    });
    expect(cur!.bands[1]).toMatchObject({ fights: 1, phase2Won: { n: 0, of: 0 }, boardsWon: null, heartsLost: null, won: { n: 0, of: 1 }, noResult: 1, manBeaten: { n: 1, of: 1 } });
    expect(cur!.bands[2]).toMatchObject({ name: "No rating", fights: 1, avgRating: null, manBeaten: { n: 0, of: 1 } });
    expect(cur!.all).toMatchObject({ name: "All", fights: 5, won: { n: 1, of: 5 }, noResult: 1, phase2Won: { n: 1, of: 2 } });
    expect(cur!.last).toBe(now - 1 * DAY);
    expect(tables[1]!.bands).toHaveLength(1);

    // The page's view: the same tables, the test fights in the window counted, the latest listed newest first (the test one too).
    const view = await fightsView(sql, now);
    expect(view.days).toBe(RECLUSE_STATS.days);
    expect(view.tables).toEqual(tables);
    expect(view.tests).toBe(1);
    expect(view.latest.map((f) => [f.at, f.test])).toEqual([
      [now - DAY + 1, 1],
      [now - DAY, 0],
      [now - 2 * DAY, 0],
      [now - 3 * DAY, 0],
      [now - 4 * DAY, 0],
      [now - 5 * DAY, 0],
      [now - 6 * DAY, 0],
    ]);
    // A wider window takes the older fight in.
    expect((await fightsView(sql, now, 60)).tables[0]!.bands[0]!.fights).toBe(4);
  });

  it("on /admin/ops (admins only): its table by band with each rate's count, the window asked (?fights=N), the latest fights, tests marked", async () => {
    const { sql, d1, a, b } = await db();
    const now = Date.now();
    await writeFight(sql, rowWith(a, b, { start: start({ at: now - 2 * DAY, childPlies: 30 }) }));
    await writeFight(sql, rowWith(a, b, { start: start({ at: now - 10 * DAY, childPlies: 30 }), test: true }));
    // (An admin signed in just now: the admin pages take a session from the last ADMIN.sessionHours only.)
    const token = await createSession(sql, a, now);
    const assets = { fetch: async () => new Response(JSON.stringify({ version: "v1", commit: "", built: "" })) };
    const e = { DB: d1, ASSETS: assets, ADMIN_EMAILS: "ann@example.com" } as never;
    const page = async (q = "") => (await (await handleOpsAdmin(new Request(`https://hunchess.com/admin/ops${q}`, { headers: { cookie: `hc_session=${token}` } }), e))!.text());
    const html = await page();
    expect(html).toContain(`<h2 id="recluse-fights">The Hidden Boss's fights</h2>`);
    expect(html).toContain(`in the last ${RECLUSE_STATS.days} days, test fights left out (1 in the window)`);
    expect(html).toContain(`<b>${strengthLabel(CHILD).replace(/'/g, "&#39;")}</b>`);
    // (One fight in the 1600 band: beaten on every board.)
    expect(html).toContain(`<tr><td>1600 to 1799</td><td>1</td><td>1600</td><td>100% <span class="muted">(1 of 1)</span></td>`);
    expect(html).toContain(`<td>His room <span class="muted">(test)</span></td>`);
    expect(html).toContain("<td>Phase 2, 4 boards won</td><td>won (boards)</td>");
    // A window of 1 day: no fights there; the list says so.
    const narrow = await page("?fights=1");
    expect(narrow).toContain("in the last 1 day, test fights left out (0 in the window)");
    expect(narrow).toContain("No fights in this window.");
    // Anyone else: Not found, as the rest of the page.
    const guest = await createGuest(sql, now, "Guest");
    expect((await handleOpsAdmin(new Request("https://hunchess.com/admin/ops", { headers: { cookie: `hc_session=${guest.token}` } }), e))!.status).toBe(404);
  });

  it("rates: a whole percent, none out of nothing; the page's days asked: 1 to maxDays, else the default", () => {
    expect(pct({ n: 1, of: 3 })).toBe(33);
    expect(pct({ n: 0, of: 0 })).toBeNull();
    expect(fightDays("7")).toBe(7);
    expect(fightDays(String(RECLUSE_STATS.maxDays))).toBe(RECLUSE_STATS.maxDays);
    for (const bad of [null, "", "0", "-3", "2.5", String(RECLUSE_STATS.maxDays + 1), "abc"]) expect(fightDays(bad)).toBe(RECLUSE_STATS.days);
  });
});
