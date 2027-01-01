import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { matchSignals, type FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema, recordResult, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { placeWaiting, caseOf, letGoOld, LET_GO, PLACE, purgeEvidence, raiseCase, recordFairPlay, reportPlayer, setCase, decide } from "../src/fairplay.ts";
import { deepCheckRun, type DeepSearch } from "../src/fairplay-deep.ts";
import { counted } from "../src/query-count.ts";
import { memoryDb, sharedGame } from "./memory-db.ts";
const DAY = 86_400_000, T = Date.UTC(2026, 11, 1, 5);
const out = (k: string, v: unknown) => console.log(`PROBE ${k}: ${JSON.stringify(v)}`);
async function player(sql: Sql, name: string): Promise<User> { const g = await createGuest(sql, 1000, name); return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, 1000); }
const OPEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
const picks = (n: number, engine: boolean, o: Partial<FairMove> = {}): FairMove[] => Array.from({ length: n }, (_, i) => ({ ply: 14 + 2 * i, fen: OPEN, move: engine ? "f1b5" : "a2a3", best: "f1b5", loss: engine ? 0 : 12, bestExp: 0.55, near: 1, gap: 3, crowd: 40, crowdFound: engine && i % 4 === 0 ? 2 : 24, thinkMs: engine ? 3500 : 6000, away: 0, legal: 27, top: ["f1b5", "f1c4", "d2d4"], ...o }));
const search: DeepSearch = async (_f, moves) => moves.map((m) => ({ move: m, expected: m === "f1b5" ? 0.6 : m === "a2a3" ? 0.4 : 0.5 }));
const places = async (sql: Sql, id: string) => (await sql.all("SELECT id FROM fairplay_log WHERE user_id = ? AND by = 'reports' AND substr(reason, 1, ?) = ?", id, PLACE.length, PLACE)).length;
describe("probes", () => {
  it("A one match alone", async () => {
    const rows = [];
    for (const n of [12, 16, 20, 25, 30, 40]) for (const every of [4, 2, 1]) { const mv = picks(n, true).map((m, i) => ({ ...m, crowdFound: i % every === 0 ? 2 : 24 })); rows.push([n, every, matchSignals(mv, null).score, matchSignals(mv, 1500).score]); }
    out("A scores [counted, a hard find every, no history, history 1500]", rows);
    const { sql } = memoryDb(); await ensureSchema(sql); const p = await player(sql, "One");
    const r = await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: picks(40, true).map((m, i) => ({ ...m, crowdFound: i % 2 ? 24 : 2 })) }, T);
    out("A one match", [r.summary.score, r.verdict, r.acted, (await caseOf(sql, p.id))?.status]);
  });
  it("B capped, then at fullScore", async () => {
    let shown = 0;
    for (const good of [9, 10]) for (const off of [1.2, 2]) for (const cf of [10, 24]) {
      const { sql } = memoryDb(); await ensureSchema(sql); const p = await player(sql, "Cap");
      await sql.run("UPDATE users SET rating = 1500 WHERE id = ?", p.id);
      const mv = picks(14, true).map((m, i) => ({ ...m, crowdFound: cf, loss: i < good ? 0 : off }));
      const r = await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: mv }, T - 1000);
      if (r.summary.score < 3 || r.summary.score >= 8) continue;
      for (let i = 0; i < 4; i++) await deepCheckRun(sql, search, T + i, { perRun: 400, all: true });
      const m = (await sql.first<{ score: number; deep_queued: number; checked: number }>("SELECT score, deep_queued, deep_done, json_extract(summary,'$.deepChecked') AS checked, counted FROM fairplay_matches"))!;
      if (m.score >= 8 && shown++ < 1) out("B judges' score, then after the reads", [good, off, cf, r.summary.score, m, (await caseOf(sql, p.id))?.status]);
    }
    out("B found", shown);
  });
  it("A2 one match, a player with a 1500 rating", async () => {
    for (const n of [12, 16, 20]) { const { sql } = memoryDb(); await ensureSchema(sql); const p = await player(sql, "Honest"); await sql.run("UPDATE users SET rating = 1500 WHERE id = ?", p.id);
      const r = await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: picks(n, true, { thinkMs: 9000 }) }, T); out(`A2 ${n} counted`, [r.summary.score, r.verdict, r.acted]); }
  });
  it("E2 a match's end with 20 old cases, all told", async () => {
    for (const n of [0, 20]) { const { sql } = memoryDb(); await ensureSchema(sql); const me = await player(sql, "Me");
      for (let i = 0; i < n; i++) { const p = await player(sql, `Old${i}`); await raiseCase(sql, p.id, "review", "detection", "a match scored 9.1", T - DAY); }
      const c = counted(sql); await recordFairPlay(c.sql, me.id, { lobby: "ENDDD", mode: "crowd", moves: picks(12, false) }, T + (n + 1) * DAY); out(`E2 ${n} old cases`, c.used()); }
  });
  it("C report during the match, then its results", async () => {
    const { sql } = memoryDb(); await ensureSchema(sql); const [a, b] = [await player(sql, "Ann"), await player(sql, "Bob")];
    out("C during", [await reportPlayer(sql, a, b.id, "Cheating", "QWERT", T), await places(sql, b.id)]);
    for (const u of [a, b]) { await recordFairPlay(sql, u.id, { lobby: "QWERT", mode: "crowd", moves: picks(12, false) }, T + 60_000); await recordResult(sql, u.id, { mode: "crowd", online: true, placement: 3, players: 100, lobby: "QWERT", ranked: true }, T + 60_000); }
    out("C after the results", [await reportPlayer(sql, a, b.id, "Cheating", "QWERT", T + 120_000), await places(sql, b.id), await sql.all("SELECT user_id, deep_queued FROM fairplay_matches")]);
  });
  it("D clean from reads made before the report", async () => {
    const { sql } = memoryDb(); await ensureSchema(sql); const a = await player(sql, "Ann"); const ps: User[] = [];
    for (let i = 0; i < 4; i++) { const p = await player(sql, `P${i}`); ps.push(p); await sharedGame(sql, a.id, p.id); await recordFairPlay(sql, p.id, { lobby: `L${i}AAA`, mode: "crowd", moves: picks(12, false) }, T - 5 * DAY); await sql.run("UPDATE fairplay_matches SET deep_queued = 1 WHERE user_id = ?", p.id); }
    await deepCheckRun(sql, search, T - 4 * DAY, { perRun: 4000, all: true });
    for (const [i, p] of ps.entries()) { await recordFairPlay(sql, p.id, { lobby: `M${i}AAA`, mode: "crowd", moves: picks(12, false) }, T - 1000); await reportPlayer(sql, a, p.id, "Cheating", `M${i}AAA`, T + i); }
    out("D places with nothing read since the reports", await Promise.all(ps.map((p) => places(sql, p.id))));
  });
  it("E query count at a match's end with old cases", async () => {
    for (const n of [0, 5, 20, 40]) for (const now of ["let go", "review again"]) {
      const { sql } = memoryDb(); await ensureSchema(sql); const me = await player(sql, "Me");
      for (let i = 0; i < n; i++) { const p = await player(sql, `Old${i}`); if (now === "review again") for (let k = 0; k < 5; k++) await sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary) VALUES (?, 'X', 'crowd', ?, 20, 1500, 9, 'none', '{}')", p.id, T - DAY - k); await raiseCase(sql, p.id, "review", "detection", "a match scored 9.1", T - DAY); }
      const c = counted(sql); await letGoOld(c.sql, T); const a = c.used(); await letGoOld(c.sql, T + 1);
      out(`E ${n} old cases, ${now}`, [a, c.used() - a]);
    }
  });
  it("F twice at once, and a person's decision between", async () => {
    const mk = async (again: boolean) => { const { sql } = memoryDb(); await ensureSchema(sql); const p = await player(sql, "P"); if (again) for (let k = 0; k < 5; k++) await sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary) VALUES (?, 'X', 'crowd', ?, 20, 1500, 9, 'none', '{}')", p.id, T - DAY - k); await raiseCase(sql, p.id, "review", "detection", "a match scored 9.1", T - DAY); return { sql, p }; };
    for (const again of [false, true]) { const { sql, p } = await mk(again); await Promise.all([letGoOld(sql, T), letGoOld(sql, T)]); out(`F twice, ${again ? "review again" : "let go"}`, [(await caseOf(sql, p.id))?.status, await sql.all("SELECT action, by, reason FROM fairplay_log WHERE at >= ?", T)]); }
    for (const again of [false, true]) { const { sql, p } = await mk(again); let done = false;
      const racing: Sql = { ...sql, all: async (q: string, ...a: unknown[]) => { const r = await sql.all(q, ...a); if (!done && q.includes("INDEXED BY fairplay_cases_status")) { done = true; await decide(sql, p.id, "clear", "admin:e", "honest", T - 5); } return r as never; } };
      await letGoOld(racing, T); out(`F cleared between, ${again ? "review again" : "let go"}`, [(await caseOf(sql, p.id))?.status, (await caseOf(sql, p.id))?.decided_by]); }
  });
  it("I the shipped setting: a linked account, one match", async () => {
    const { sql } = memoryDb(); await ensureSchema(sql); const [pat, alt] = [await player(sql, "Pat"), await player(sql, "Alt")];
    await setCase(sql, pat.id, "pool", "detection", "level ban: one match", T - DAY, null, "crowd"); await sql.run("UPDATE users SET rating = 1500 WHERE id = ?", alt.id);
    await raiseCase(sql, alt.id, "watch", "evasion", `linked to pooled account ${pat.id}: plays from its device`, T - 1000);
    const r = await recordFairPlay(sql, alt.id, { lobby: "AAAAA", mode: "crowd", moves: picks(20, true) }, T); out("I linked, one match", [r.summary.score, r.verdict, r.acted, (await caseOf(sql, alt.id))?.status]);
  });
  it("J a pooled-by-the-old-rule linked account at the deploy", async () => {
    const { sql } = memoryDb(); await ensureSchema(sql); const [pat, alt] = [await player(sql, "Pat"), await player(sql, "Alt")];
    await setCase(sql, alt.id, "pool", "detection", `level review (linked to pooled account ${pat.id}): a match scored 8.2`, T - DAY, null, "crowd"); await letGoOld(sql, T); out("J", (await caseOf(sql, alt.id))?.status);
  });
  it("K clean when nothing was read since the report (each player's one match read to the cap before it)", async () => {
    const { sql } = memoryDb(); await ensureSchema(sql); const a = await player(sql, "Ann"); const ps: User[] = [];
    for (let i = 0; i < 4; i++) { const p = await player(sql, `P${i}`); ps.push(p); await sharedGame(sql, a.id, p.id); await recordFairPlay(sql, p.id, { lobby: `L${i}AAA`, mode: "crowd", moves: picks(12, false) }, T - 5 * DAY); await sql.run("UPDATE fairplay_matches SET deep_queued = 1 WHERE user_id = ?", p.id); }
    for (let i = 0; i < 5; i++) await deepCheckRun(sql, search, T - 4 * DAY + i, { perRun: 4000, all: true });
    const before = await sql.all("SELECT deep_queued AS q, deep_done AS d, json_extract(summary, '$.deepAt') AS at FROM fairplay_matches");
    for (const [i, p] of ps.slice(0, 3).entries()) await reportPlayer(sql, a, p.id, "Cheating", null, T + i);
    const r = await deepCheckRun(sql, search, T + 100, { perRun: 4000, all: true });
    await reportPlayer(sql, a, ps[3]!.id, "Cheating", null, T + 200);
    out("K before; the run after the reports; places", [before, r, await sql.all("SELECT json_extract(summary, '$.deepAt') AS at FROM fairplay_matches"), await Promise.all(ps.map((p) => places(sql, p.id)))]);
  });
  it("L report during the match, the schedule after it", async () => {
    const { sql } = memoryDb(); await ensureSchema(sql); const [a, b] = [await player(sql, "Ann"), await player(sql, "Bob")];
    await reportPlayer(sql, a, b.id, "Cheating", "QWERT", T);
    for (const u of [a, b]) { await recordFairPlay(sql, u.id, { lobby: "QWERT", mode: "crowd", moves: picks(12, false) }, T + 60_000); await recordResult(sql, u.id, { mode: "crowd", online: true, placement: 3, players: 100, lobby: "QWERT", ranked: true }, T + 60_000); }
    await placeWaiting(sql, T + 120_000); out("L", [await places(sql, b.id), await sql.all("SELECT deep_queued FROM fairplay_matches ORDER BY id")]);
  });
  it("M a capped match at fullScore of a pooled or banned player, or one with a case decided since", async () => {
    for (const status of ["pool", "banned", "watch", "review", "cleared"]) {
      const { sql } = memoryDb(); await ensureSchema(sql); const p = await player(sql, "Pat");
      await recordFairPlay(sql, p.id, { lobby: "LAAAA", mode: "crowd", moves: picks(14, false) }, T);
      await sql.run("DELETE FROM fairplay_cases");
      await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at, decided_at) VALUES (?, ?, 'x', 1, 1, ?)", p.id, status, status === "cleared" ? T + 1 : null);
      await sql.run("UPDATE fairplay_matches SET deep_queued = 1");
      const runs: unknown[] = [];
      for (let i = 0; i < 4; i++) { const r = await deepCheckRun(sql, search, T + 1000 + i, { perRun: 4000, all: true }); runs.push([(r as any).checked ?? r, await sql.first("SELECT deep_queued AS q, deep_done AS d, ROUND(score, 1) AS s, json_extract(summary, '$.deepChecked') AS c FROM fairplay_matches")]); }
      out("M " + status, runs);
    }
  });
  it("N old report watches whose games read watch today, then one to let go", async () => {
    for (const n of [0, 9, 10, 12]) {
      const { sql } = memoryDb(); await ensureSchema(sql);
      const old = async (name: string, at: number, high: boolean) => {
        const p = await player(sql, name);
        if (high) { await recordFairPlay(sql, p.id, { lobby: "LAAAA", mode: "crowd", moves: picks(16, true) }, T - 2 * DAY); await sql.run("DELETE FROM fairplay_cases WHERE user_id = ?", p.id); await sql.run("DELETE FROM fairplay_log WHERE user_id = ?", p.id); }
        await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'watch', 'reported: Cheating', ?, ?)", p.id, at, at);
        await sql.run("INSERT INTO fairplay_log (user_id, at, action, by, reason) VALUES (?, ?, 'watch', 'reports', 'reported: Cheating')", p.id, at);
        return p;
      };
      const stay: User[] = []; for (let i = 0; i < n; i++) stay.push(await old(`S${i}`, T - 20 * DAY + i, true));
      const go = await old("Go", T - 10 * DAY, false);
      for (let i = 0; i < 20; i++) await letGoOld(sql, T + i * 900_000);
      out(`N ${n} that stay: levels seen, the other's status after 20 runs`, [n ? (await caseOf(sql, stay[0]!.id))?.status : "-", (await caseOf(sql, go.id))?.status]);
    }
  });
  it("O a report on a player in review who is cleared within the 3 hours", async () => {
    const { sql } = memoryDb(); await ensureSchema(sql); const [a, b] = [await player(sql, "Ann"), await player(sql, "Bob")]; await sharedGame(sql, a.id, b.id);
    await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'review', 'x', 1, 1)", b.id);
    await reportPlayer(sql, a, b.id, "Cheating", "QWERT", T); const before = await places(sql, b.id);
    await sql.run("UPDATE fairplay_cases SET status = 'cleared', decided_at = ?, decided_by = 'admin:e' WHERE user_id = ?", T + 1000, b.id);
    await placeWaiting(sql, T + 60_000); out("O places before, after", [before, await places(sql, b.id)]);
  });
  it("N2 a report watch, then a watch-level match through recordFairPlay: what the log holds, and the sweep", async () => {
    const { sql } = memoryDb(); await ensureSchema(sql); const p = await player(sql, "Ann"); const at = T - 2 * DAY;
    await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'watch', 'reported: Cheating', ?, ?)", p.id, at, at);
    await sql.run("INSERT INTO fairplay_log (user_id, at, action, by, reason) VALUES (?, ?, 'watch', 'reports', 'reported: Cheating')", p.id, at);
    const r = await recordFairPlay(sql, p.id, { lobby: "LAAAA", mode: "crowd", moves: picks(16, true) }, T - DAY);
    const log = await sql.all("SELECT action, by, reason FROM fairplay_log"); const u = (await caseOf(sql, p.id))?.updated_at;
    await letGoOld(sql, T); out("N2", [r.verdict, r.acted, log, u === at ? "updated_at as opened" : "updated_at moved", (await caseOf(sql, p.id))?.status, (await caseOf(sql, p.id))?.updated_at === u]);
  });
  it("Q many waiting at once: who has a place after each run", async () => {
    const { sql } = memoryDb(); await ensureSchema(sql); const ps: User[] = [];
    for (let i = 0; i < 14; i++) ps.push(await player(sql, `P${i}`));
    for (let i = 0; i < 14; i++) await reportPlayer(sql, ps[i]!, ps[(i + 1) % 14]!.id, "Cheating", "QWERT", T + i);
    for (let i = 2; i < 9; i++) await reportPlayer(sql, ps[i]!, ps[0]!.id, "Cheating", "QWERT", T + 100 + i);
    const at = T + 60_000;
    for (const u of ps) { await recordFairPlay(sql, u.id, { lobby: "QWERT", mode: "crowd", moves: picks(12, false) }, at); await recordResult(sql, u.id, { mode: "crowd", online: true, placement: 3, players: 100, lobby: "QWERT", ranked: true }, at); }
    const runs: number[] = []; for (let i = 1; i <= 5; i++) { await placeWaiting(sql, at + i * 900_000); runs.push((await sql.first<{ n: number }>("SELECT COUNT(DISTINCT user_id) AS n FROM fairplay_log WHERE by = 'reports'"))!.n); }
    out("Q placed after each run, of 14", [runs, (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM fairplay_matches WHERE deep_queued = 1"))!.n]);
  });
  it("R no code sent during the match: after the results, the schedule and a second report", async () => {
    const { sql } = memoryDb(); await ensureSchema(sql); const [a, b] = [await player(sql, "Ann"), await player(sql, "Bob")];
    await reportPlayer(sql, a, b.id, "Cheating", null, T); for (const u of [a, b]) await recordResult(sql, u.id, { mode: "crowd", online: true, placement: 3, players: 100, lobby: "QWERT", ranked: true }, T + 60_000);
    await placeWaiting(sql, T + 120_000); const again = await reportPlayer(sql, a, b.id, "Cheating", null, T + 130_000); out("R", [await places(sql, b.id), again]);
  });
  it("H the let-go reason and the person's page", async () => { out("H", LET_GO); expect(1).toBe(1); void purgeEvidence; void FAIRPLAY; });
});
