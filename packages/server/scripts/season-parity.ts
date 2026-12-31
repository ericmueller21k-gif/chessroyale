/**
 * The season sim's proof (fairplay-season-sim.ts mirrors the server's database steps in memory): a small season's every game, deep read
 * and decision replayed in order through the real server functions on an in-memory database (server recordFairPlay, settleGame,
 * duelRelevel, deepCheckRun, decide, purgeEvidence), and every player's status compared after each step. Prints each player's first
 * difference, then how many never differed.
 *
 *   SEASON=parity SEASON_PLAYERS=150 SEASON_DAYS=40 SEASON_SHARES=0.2 SEASON_HONEST=skill npx tsx packages/sim/scripts/fairplay-duel-sim.ts
 *
 * What it can't show: the order the host reads 1 v 1 sides in is taken from the sim (it calls core's duelDeepOrder, as the server does),
 * and the devices' scoring of a game is skipped (its result, the checked moves, is stored directly).
 */
import type { DuelMove, FairMove } from "@chessroyale/anticheat";
import { START_FEN, applyMove, legalMoves } from "@chessroyale/chess";
import { packDuelMove } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { decide, purgeEvidence, recordFairPlay } from "../src/fairplay.ts";
import { deepCheckRun } from "../src/fairplay-deep.ts";
import { duelRelevel, endStaleWaits, settleGame } from "../src/fairplay-duel.ts";
import { memoryDb } from "../test/memory-db.ts";
import type { SeasonEvent } from "../../sim/scripts/fairplay-season-sim.ts";

/** Day 0 of the season on the server's clock (a whole UTC day, so the day's budget and off-peak hours fall as in the sim). */
const T0 = 20_600 * 86_400_000;
const HOUR = 3_600_000;

/** A legal game off the known openings, long enough for the sim's plies: only their count matters, each move's numbers are stored. */
function filler(): string[] {
  let x = 11;
  for (;;) {
    const moves: string[] = [];
    let fen = START_FEN;
    while (moves.length < 100) {
      const legal = legalMoves(fen);
      if (legal.length < 2) break;
      x = (x * 1103515245 + 12345) % 2147483648;
      moves.push(legal[x % legal.length]!);
      fen = applyMove(fen, moves.at(-1)!);
    }
    if (moves.length === 100) return moves;
  }
}

export function seasonParity() {
  const events: SeasonEvent[] = [];
  async function replay() {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const ids: string[] = [];
    const resident = (await createGuest(sql, T0, "R")).user.id;
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", resident);
    const moves = filler();
    // (A game here is two bank games one after the other: the second's plies go after the first's.)
    const plies = (ms: readonly DuelMove[]): DuelMove[] => {
      let add = 0;
      let last = -1;
      return ms.map((m) => {
        if (m.ply + add <= last) add = Math.ceil((last + 1 - m.ply) / 2) * 2;
        last = m.ply + add;
        return { ...m, ply: last };
      });
    };
    const prices = (ms: readonly DuelMove[], level: number) => ({ L: level, v: Object.fromEntries(ms.map((m) => [m.ply, [...(m.human ?? [0, 0]), m.humanPlayed ?? 0]])) });
    const topLevel = new Map<string, number>();
    const tops = (ms: readonly DuelMove[]) => Object.fromEntries(ms.filter((m) => m.humanTop).map((m) => [m.ply, [...m.humanTop!, 0]]));
    const pack = (ms: readonly DuelMove[]) => ms.map((m) => packDuelMove({ ...m, ...(m.sound === undefined ? {} : { classes: { near: Array.from({ length: m.sound }, () => "a2a3"), good: [] } }) }));
    /** The crowd's engine server, answering as the sim's deep check does: the pick (first of its first group) at the sim's rank and loss. */
    const { deepOf } = await import("../../sim/scripts/fairplay-season-sim.ts");
    let ask: { fen: string; left: number; score: (m: string) => number } | null = null;
    let made = 0;
    const search = async (fen: string, group: readonly string[]) => {
      if (!ask || ask.fen !== fen || ask.left === 0) {
        const pick = group[0]!;
        const d = deepOf(fen, pick)!;
        const at = d.order.indexOf(pick);
        const own = pick === d.best ? 0.9 : 0.9 - d.loss / 100 - 1e-6;
        ask = {
          fen,
          left: Math.ceil(legalMoves(fen).length / 8),
          score: (m) => {
            const i = d.order.indexOf(m);
            return m === pick ? own : i >= 0 && (at < 0 || i < at) ? 0.9 - 1e-8 * i : own - 0.001 * (i < 0 ? 50 : i);
          },
        };
      }
      ask.left--;
      made++;
      return group.map((move) => ({ move, expected: Math.max(0, ask!.score(move)) }));
    };
    const statuses = async () => {
      const rows = await sql.all<{ user_id: string; status: string; locked: number | null }>("SELECT c.user_id, c.status, p.locked_at AS locked FROM fairplay_cases c LEFT JOIN anticheat_pool p ON p.user_id = c.user_id");
      return new Map(rows.map((r) => [r.user_id, `${r.status === "cleared" || r.status === "closed" ? "none" : r.status}${r.status === "pool" && r.locked ? " (locked)" : ""}`]));
    };
    const different = new Map<number, string>();
    const seen: Record<string, number> = {};
    const names = new Map<number, string>();
    let checks = 0;
    let simSearches = 0;
    let unasked = 0;
    let reads = 0;
    let topsWrong = 0;
    for (const e of events) {
      const now = "at" in e ? T0 + e.at : T0;
      if (e.t === "player") {
        const id = (await createGuest(sql, T0, `P${e.id}`)).user.id;
        ids[e.id] = id;
        await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws) VALUES (?, ?, ?, ?, 0, 0, 0)", id, e.rating, e.rd, e.settled ? 100 : 0);
        if (e.settled) await sql.run("INSERT INTO fairplay_duel_trail (user_id, trail) VALUES (?, ?)", id, JSON.stringify(Array.from({ length: 50 }, () => [e.rating, e.rd])));
      } else if (e.t === "duel") {
        const side = (s: typeof e.w) => {
          const ms = plies(s.moves);
          return { src: "server", done: true, at: now, m: pack(ms), h: prices(ms, s.level), tops: tops(ms) };
        };
        const w = side(e.w);
        const b = e.b ? side(e.b) : null;
        const pre = { w: { r: e.w.rating, rd: e.w.rd, g: e.w.games }, b: e.b ? { r: e.b.rating, rd: e.b.rd, g: e.b.games } : { r: e.w.rating, rd: 80, g: 100 } };
        await sql.run(
          `INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce, pre, checked) VALUES (?, ?, ?, 'blitz', ?, 'resign', ?, ?, ?, ?, 'x', ?, ?)`,
          e.game,
          ids[e.w.id]!,
          e.b ? ids[e.b.id]! : resident,
          e.score === 1 ? "1-0" : e.score === 0 ? "0-1" : "1/2-1/2",
          moves.join(" "),
          moves.map(() => 0).join(" "),
          now - 600_000,
          now,
          JSON.stringify(pre),
          JSON.stringify({ w: { ...w, tops: undefined }, ...(b ? { b: { ...b, tops: undefined } } : {}) }),
        );
        // (The review level's prices belong to the level the server works out as it settles, the core's duelReviewTop as the sim's.)
        const { duelReviewTop } = await import("@chessroyale/anticheat");
        for (const [c, s, x] of [["w", e.w, w], ["b", e.b, b]] as const) {
          if (!s || !x || !Object.keys(x.tops).length) continue;
          const snap = await sql.first<{ snap: string | null }>("SELECT snap FROM anticheat_pool WHERE user_id = ?", ids[s.id]!);
          const r = snap?.snap ? (JSON.parse(snap.snap) as { rating: number; rd: number }) : null;
          const top = duelReviewTop({ level: s.level, rating: r?.rating ?? s.rating, rd: r?.rd ?? s.rd });
          if (!top) topsWrong++;
          else {
            topLevel.set(`${e.game}${c}`, top.level);
            await sql.run(`UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${c}.ht', json(?)) WHERE id = ?`, JSON.stringify({ L: top.level, v: x.tops }), e.game);
          }
        }
        for (const s of [e.w, e.b]) if (s) await sql.run("UPDATE ranked_1v1 SET rating = ?, rd = ? WHERE user_id = ?", s.after.rating, s.after.rd, ids[s.id]!);
        await settleGame(sql, e.game, now + 1);
        for (const c of e.b ? ["w", "b"] : ["w"]) await sql.run(`UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${c}.src', 'devices') WHERE id = ?`, e.game);
      } else if (e.t === "deep") {
        const row = await sql.first<{ white_id: string; checked: string }>("SELECT white_id, checked FROM ranked_1v1_games WHERE id = ?", e.game);
        if (!row || different.has(e.id)) continue;
        const c = row.white_id === ids[e.id] ? "w" : "b";
        const s = (JSON.parse(row.checked) as Record<string, Record<string, unknown>>)[c]!;
        reads++;
        if (!s.want) unasked++;
        const ms = plies(e.moves);
        const next = { ...s, dm: pack(ms), dh: prices(ms, s.L as number), ...(s.T !== undefined ? { dht: { L: s.T, v: tops(ms) } } : {}), dat: now };
        delete (next as Record<string, unknown>).want;
        delete (next as Record<string, unknown>).t;
        await sql.run(`UPDATE ranked_1v1_games SET checked = json_set(checked, '$.${c}', json(?)) WHERE id = ?`, JSON.stringify(next), e.game);
      } else if (e.t === "crowd") await recordFairPlay(sql, ids[e.id]!, { lobby: e.lobby, mode: "crowd", moves: e.moves as FairMove[], since: now }, now);
      else if (e.t === "crowdRun") {
        simSearches += e.searches;
        for (let i = 0; i < 100; i++) if (!(await deepCheckRun(sql, search, now, { perRun: 2000 })).searches) break;
      } else if (e.t === "decide") {
        const pooled = (await statuses()).get(ids[e.id]!)?.startsWith("pool");
        await decide(sql, ids[e.id]!, e.ban ? "ban" : pooled ? "release" : "clear", "admin:sim", "decided by the season's person", now);
      } else if (e.t === "day") {
        await purgeEvidence(sql, now, true);
        await endStaleWaits(sql, now);
      } else {
        if (e.after === "the host") for (const id of new Set(events.slice(Math.max(0, events.indexOf(e) - 2000), events.indexOf(e)).flatMap((x) => (x.t === "deep" && x.at === e.at + HOUR ? [x.id] : [])))) if (!different.has(id)) await duelRelevel(sql, ids[id]!, now + HOUR);
        const at = await statuses();
        checks++;
        for (const r of e.rows) {
          const mine = `${r.status}${r.status === "pool" && r.locked ? " (locked)" : ""}`;
          const theirs = at.get(ids[r.id]!) ?? "none";
          if (names.get(r.id) !== mine && !different.has(r.id)) {
            if (names.has(r.id)) {
              const k = `${names.get(r.id)} → ${mine}`;
              seen[k] = (seen[k] ?? 0) + 1;
            }
            names.set(r.id, mine);
          }
          if (mine !== theirs && !different.has(r.id)) {
            const why = await sql.first<{ reason: string }>("SELECT reason FROM fairplay_cases WHERE user_id = ?", ids[r.id]!);
            different.set(r.id, `day ${(e.at / 86_400_000).toFixed(2)}, after ${e.after}: player ${r.id}: sim ${mine}, server ${theirs} (${why?.reason ?? "no case"})`);
          }
          // (The sim's rating is the one the server's own ranked code would have written.)
          await sql.run("UPDATE ranked_1v1 SET rating = ? WHERE user_id = ? AND ABS(rating - ?) > 1e-9", r.rating, ids[r.id]!, r.rating);
        }
      }
    }
    console.log(`parity: ${events.length} events, ${checks} comparisons of ${ids.length} players' status`);
    console.log(`the same all season: ${ids.length - different.size} of ${ids.length}`);
    console.log(`changes both made: ${JSON.stringify(seen)}`);
    console.log(`the crowd's searches: sim ${simSearches}, server ${made}; 1 v 1 deep reads the server hadn't asked for: ${unasked} of ${reads}; review levels missing: ${topsWrong}`);
    for (const d of different.values()) console.log(`  ${d}`);
  }
  return { trace: (e: SeasonEvent) => void events.push(e), replay };
}
