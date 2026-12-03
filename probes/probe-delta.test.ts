import { describe, expect, it, vi } from "vitest";
import { PAYMENTS, SOLO_CHECK } from "@chessroyale/core";
import { START_FEN, applyMove, checkSoloLog, type SoloLog } from "@chessroyale/chess";
import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
import { lockerState } from "../src/locker.ts";
import { answerBand, chargeback, creditPurchase, orderNumber, recordCheckout, refundCoins } from "../src/purchases.ts";
import { memoryDb } from "./memory-db.ts";
import { soloLog } from "./solo-log.ts";
import { madeUpGame } from "../../chess/test/solo-games.ts";

/**
 * Delta probes for the review of PR #1192's fixes (branch review/money-audit-fixes-delta, review.md). Each states what an outsider
 * expects; a failure is a finding. Copy to packages/server/test/ on claude/money-audit-fixes and run
 * `npx vitest run packages/server/test/probe-delta.test.ts`.
 */

vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
vi.mock("@chessroyale/core", async (orig) => {
  const core = await orig<typeof import("@chessroyale/core")>();
  return { ...core, SHOP_FREE: false, PAYMENTS: { ...core.PAYMENTS, live: true } };
});

const MIN = 60_000;
const HOUR = 3_600_000;

async function bot(email: string) {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const me = await signInWithIdentity(sql, (await createGuest(sql, Date.now(), "Player")).user, "email", email, {}, Date.now());
  const cookie = `hc_session=${await createSession(sql, me.id, Date.now())}`;
  const post = async (path: string, body: unknown) =>
    (await (await handleAccountApi(new Request(`https://hunchess.com${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie } }), { DB: d1 } as never))!.json()) as Record<string, unknown>;
  const played = async (minutes: number, mode: string, result: object) => {
    const { game } = (await post("/api/xp/solo/start", { mode })) as { game: string };
    await sql.run("UPDATE solo_games SET started_at = started_at - ? WHERE user_id = ?", minutes * MIN, me.id);
    return (await post("/api/results", { placement: 1, players: mode === "classic" ? 64 : 1, mode, game, moves: 60, won: true, teamWon: true, ...result })) as {
      xp: { none?: string; parts: { label: string }[] } | null;
    };
  };
  const got = async () => {
    const locker = await lockerState(sql, me.id);
    const wallet = await sql.first<{ coins: number; xp: number }>("SELECT coins, xp FROM wallets WHERE user_id = ?", me.id);
    return { coins: wallet?.coins ?? 0, xp: wallet?.xp ?? 0, crates: locker.crates, keys: locker.keys };
  };
  return { sql, me, post, played, got };
}

/** The knights out and back, `plies` long, from `start`. */
const shuffle = (plies: number) => Array.from({ length: plies }, (_, i) => ["g1f3", "g8f6", "f3g1", "f6g8"][i % 4]!);
/** White's turns of a knight shuffle from `start`: [position, move] at each of White's plies. */
function whiteTurns(start: string, history: string[]): [string, string][] {
  const out: [string, string][] = [];
  let fen = start;
  for (let i = 0; i < history.length; i++) {
    if (i % 2 === 0) out.push([fen, history[i]!]);
    fen = applyMove(fen, history[i]!);
  }
  return out;
}

describe("D1: a base that changes nothing resets the repetition count", () => {
  // 120 plies of the knights out and back (60 of White's moves: the boss cap), with a base every 8 plies that is the position the board
  // is already in. No chess program, no game: a static record.
  const history = shuffle(120);
  const log: SoloLog = {
    turns: whiteTurns(START_FEN, history),
    boards: [{ history, bases: Array.from({ length: 15 }, (_, k) => ({ ply: (k + 1) * 8, fen: START_FEN })) }],
    side: "w",
  };
  it("the knights out and back 30 times, kept going by no-op bases, is not a won boss battle", () => {
    const r = checkSoloLog(log, { mode: "boss", won: true, ms: 60 * MIN });
    console.log("D1: knight shuffle + no-op bases:", r);
    expect(r).toMatchObject({ ok: false });
  });
  it("...and through the API it pays nothing", async () => {
    const b = await bot("noop@example.com");
    const r = await b.played(30, "boss", { log, bossId: "pig" });
    console.log("D1 API:", r.xp?.parts.map((p) => p.label), await b.got());
    expect(r.xp).toMatchObject({ none: "unchecked" });
  });
});

describe("D2: a Chess960 base turns the repetition and fifty-move rules off", () => {
  // The standard start written with Chess960 castling rights (files): isChess960Fen says yes, so replay() makes no Chess and never counts
  // a repetition. The knights out and back 30 times, then the cap.
  const START_960 = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 0 1";
  const history = shuffle(120);
  const log: SoloLog = { turns: whiteTurns(START_960, history), boards: [{ history, bases: [{ ply: 0, fen: START_960 }] }], side: "w" };
  it("is not a won boss battle", () => {
    const r = checkSoloLog(log, { mode: "boss", won: true, ms: 60 * MIN });
    console.log("D2: knight shuffle on a 960 base:", r);
    expect(r).toMatchObject({ ok: false });
  });
});

describe("D3: a 50 v 50 base's move number shows a win at the move limit", () => {
  // A base at ply 0: the start, its move number 60 (the 50 v 50's crowdMoveLimit). winShown reads moveNumber(fen).
  // (Through the API the turns must reach XP.minMoves, so 15 of them: the tests' made-up game, its board starting at move 60.)
  const game = madeUpGame(15);
  const log: SoloLog = { turns: game.mine, boards: [{ history: game.history, bases: [{ ply: 0, fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 60" }] }], side: "w" };
  it("15 moves and a made-up move number is not a won 50 v 50", () => {
    const r = checkSoloLog(log, { mode: "crowd", won: true, ms: 30 * MIN });
    console.log("D3: 15 moves, base at move 60:", r);
    expect(r).toMatchObject({ ok: false });
  });
  it("...and through the API it pays no Win", async () => {
    const b = await bot("crowd@example.com");
    const r = await b.played(30, "crowd", { log, players: 100 });
    console.log("D3 API:", r.xp?.parts.map((p) => p.label), await b.got());
    expect(r.xp?.parts.map((p) => p.label) ?? []).not.toContain("Win");
  });
});

describe("D4: Classic pays on positions that aren't a game", () => {
  // 20 unrelated positions (after each of White's 20 first moves), each with Black's a7a6, each twice: no position three times.
  const firsts = ["a2a3", "a2a4", "b2b3", "b2b4", "c2c3", "c2c4", "d2d3", "d2d4", "e2e3", "e2e4", "f2f3", "f2f4", "g2g3", "g2g4", "h2h3", "h2h4", "b1a3", "b1c3", "g1f3", "g1h3"];
  const turns = firsts.flatMap((m) => {
    const fen = applyMove(START_FEN, m);
    return [[fen, "a7a6"], [fen, "a7a6"]] as [string, string][];
  });
  it("40 turns of 20 unrelated positions, as a 30-minute Classic game, pay nothing", async () => {
    const b = await bot("classic@example.com");
    const r = await b.played(30, "classic", { log: { turns } });
    console.log("D4: Classic, 20 unrelated positions twice:", r.xp?.parts.map((p) => p.label), await b.got());
    expect(r.xp).toMatchObject({ none: "unchecked" });
  });
});

describe("D5: the first review's R3 on the new head (the residual, acknowledged)", () => {
  it("four posts a day of the tests' own made-up game earn what the audit measured on main", async () => {
    const b = await bot("helper@example.com");
    for (let i = 0; i < 4; i++) await b.played(30, "boss", { log: soloLog(30, "boss", true), bossId: "pig" });
    const got = await b.got();
    console.log("D5: four made-up boss wins (solo-games.ts's Scholar's mate):", got);
    expect(got).toEqual({ coins: 0, xp: 0, crates: 0, keys: 0 });
  });
});

async function buyer(sql: Sql, T0: number, session: string, pi: string) {
  const ann: User = await signInWithIdentity(sql, (await createGuest(sql, T0, "Player")).user, "email", `${session}@example.com`, {}, T0);
  expect(await answerBand(sql, ann.id, "18+", "US", T0)).toMatchObject({ ok: true });
  const pack = PAYMENTS.packs.find((p) => p.coins === 520)!;
  expect(await recordCheckout(sql, ann, pack.id, session, T0 - MIN, "US")).toMatchObject({ ok: true });
  await creditPurchase(sql, { id: session, paid: true, subtotalCents: pack.cents, taxCents: 0, currency: "usd", paymentIntent: pi, cardCountry: "US" }, T0);
  return ann;
}

describe("D6: a full Refund pressed after the dispute opened (S3's order, all coins unspent)", () => {
  it("counts as a chargeback, as a part refund pressed after it now does", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const T0 = Date.UTC(2026, 11, 2, 12, 0);
    const ann = await buyer(sql, T0, "cs_test_full000001", "pi_full");
    // Dispute opened at the bank at T0 + 30 min; Refund tapped at T0 + 1 h: Stripe refuses (disputed), the row stays pending. The whole
    // pack is unspent, so the purchase is marked `refunded`.
    expect(await refundCoins(sql, ann.id, await orderNumber("cs_test_full000001"), T0 + HOUR, async () => ({ ok: false }))).toMatchObject({ ok: true, sent: false });
    const cb = await chargeback(sql, { session: "cs_test_full000001" }, T0 + HOUR + MIN, "dp_1", T0 + 30 * MIN);
    const row = await sql.first<{ chargebacks: number; hold_until: number | null }>("SELECT chargebacks, hold_until FROM users WHERE id = ?", ann.id);
    console.log("D6: full refund pressed after the dispute:", cb, row);
    expect(row?.chargebacks).toBe(1);
  });
});

describe("D7: chargeback() without `opened` (the default: now)", () => {
  it("a part refund pressed after the dispute counts even when the caller forgets `opened`", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const T0 = Date.UTC(2026, 11, 2, 12, 0);
    const ann = await buyer(sql, T0, "cs_test_noopen0001", "pi_noopen");
    await sql.run("UPDATE wallets SET coins = coins - 300 WHERE user_id = ?", ann.id); // (spent, as the first review's R6)
    await sql.run("UPDATE purchases SET remaining = 220 WHERE session_id = ?", "cs_test_noopen0001");
    const refund = await refundCoins(sql, ann.id, await orderNumber("cs_test_noopen0001"), T0 + HOUR, async () => ({ ok: false }));
    const cb = await chargeback(sql, { session: "cs_test_noopen0001" }, T0 + HOUR + MIN, "dp_2");
    const row = await sql.first<{ chargebacks: number }>("SELECT chargebacks FROM users WHERE id = ?", ann.id);
    console.log("D7: no `opened` passed:", refund, cb, row);
    expect(row?.chargebacks).toBe(1);
  });
});

describe("D8: the worst record within SOLO_CHECK's limits", () => {
  it("costs under 100 ms (Chess960 boards: no chess.js, applyMove and gameEndWith per board)", () => {
    const START_960 = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 0 1";
    const per = Math.floor(SOLO_CHECK.maxAllPlies / SOLO_CHECK.maxBoards);
    const history = shuffle(per);
    const turns = whiteTurns(START_960, history).slice(0, 2).flatMap((t) => Array.from({ length: SOLO_CHECK.maxTurns / 2 }, () => [t[0], t[1] === "g1f3" ? "b1c3" : "b1a3"] as [string, string]));
    const log: SoloLog = {
      turns,
      boards: Array.from({ length: SOLO_CHECK.maxBoards }, () => ({ history, bases: Array.from({ length: Math.min(SOLO_CHECK.maxBases, per / 4) }, (_, k) => ({ ply: k * 4, fen: START_960 })) })),
      side: "w",
    };
    const t = performance.now();
    const r = checkSoloLog(log, { mode: "boss", won: true, ms: 60 * MIN });
    const ms = performance.now() - t;
    console.log(`D8: ${JSON.stringify(log).length} bytes, ${ms.toFixed(0)} ms:`, r);
    expect(ms).toBeLessThan(100);
  });
  it("Classic: 150 turns of Chess960 positions, no move (readable: legalMoves)", () => {
    const fens = Array.from({ length: SOLO_CHECK.maxTurns }, (_, i) => `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR ${i % 2 ? "b" : "w"} HAha - 0 ${1 + Math.floor(i / 2)}`);
    // (Each position at most twice: the castling field and side make 2 places; vary en passant-free: use the move number? placeOf drops it,
    // so use distinct pieces instead.)
    const files = "abcdefgh";
    const distinct = Array.from({ length: SOLO_CHECK.maxTurns }, (_, i) => {
      const f = files[i % 8]!;
      const r = 3 + (Math.floor(i / 8) % 4);
      const row = (rank: number) => (rank === r ? `${files.indexOf(f) ? files.indexOf(f) : ""}N${7 - files.indexOf(f) ? 7 - files.indexOf(f) : ""}` : "8");
      return `rnbqkbnr/pppppppp/${row(6)}/${row(5)}/${row(4)}/${row(3)}/PPPPPPPP/RNBQKB1R ${Math.floor(i / 32) % 2 ? "b" : "w"} HAha - 0 1`;
    });
    void fens;
    const log: SoloLog = { turns: distinct.slice(0, 128).map((f) => [f, null] as [string, null]) };
    const t = performance.now();
    const r = checkSoloLog(log, { mode: "classic", won: false, ms: 60 * MIN });
    const ms = performance.now() - t;
    console.log(`D8 Classic: ${ms.toFixed(0)} ms:`, r);
    expect(ms).toBeLessThan(100);
  });
});
