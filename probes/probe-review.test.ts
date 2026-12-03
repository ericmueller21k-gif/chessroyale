import { describe, expect, it, vi } from "vitest";
import { PAYMENTS, XP, shopItem } from "@chessroyale/core";
import { START_FEN, checkSoloLog, type SoloLog } from "@chessroyale/chess";
import { buyItem, createGuest, createSession, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
import { lockerState } from "../src/locker.ts";
import { answerBand, chargeback, creditPurchase, orderNumber, recordCheckout, refundCoins } from "../src/purchases.ts";
import { memoryDb } from "./memory-db.ts";
import { soloLog } from "./solo-log.ts";

/**
 * Probes for the review of PR #1192 (branch review/money-audit-fixes, review.md). Each states what an outsider expects; a failure is a
 * finding. Copy to packages/server/test/ on claude/money-audit-fixes and run `npx vitest run packages/server/test/probe-review.test.ts`.
 */

vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
vi.mock("@chessroyale/core", async (orig) => {
  const core = await orig<typeof import("@chessroyale/core")>();
  return { ...core, SHOP_FREE: false, PAYMENTS: { ...core.PAYMENTS, live: true } };
});

const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

async function bot(email: string) {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const me = await signInWithIdentity(sql, (await createGuest(sql, Date.now(), "Player")).user, "email", email, {}, Date.now());
  const cookie = `hc_session=${await createSession(sql, me.id, Date.now())}`;
  const post = async (path: string, body: unknown) =>
    (await (await handleAccountApi(new Request(`https://hunchess.com${path}`, { method: "POST", body: JSON.stringify(body), headers: { cookie } }), { DB: d1 } as never))!.json()) as Record<string, unknown>;
  /** start, the server's clock moved back `minutes`, then the result. */
  const played = async (minutes: number, mode: string, result: object) => {
    const { game } = (await post("/api/xp/solo/start", { mode })) as { game: string };
    await sql.run("UPDATE solo_games SET started_at = started_at - ? WHERE user_id = ?", minutes * MIN, me.id);
    return (await post("/api/results", { placement: 1, players: mode === "classic" ? 64 : 1, mode, game, moves: 30, won: true, teamWon: true, ...result })) as {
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

/** No chess at all: one position, one move, `n` times (Classic's whole check is "each move legal where it was played"). */
const oneMove = (n: number): SoloLog => ({ turns: Array.from({ length: n }, () => [START_FEN, "e2e4"] as [string, string]) });
/** No chess either, as a boss battle: a "board" whose every ply has a base putting it back at the start (a base is any position). */
const basesBoard = (n: number): SoloLog => ({
  ...oneMove(n),
  boards: [{ history: Array.from({ length: 60 }, () => "e2e4"), bases: Array.from({ length: 61 }, (_, ply) => ({ ply, fen: START_FEN })) }],
  side: "w",
});

describe("R1: Classic pays a made-up record that isn't a game of chess", () => {
  it("one position and one move, 30 times, as a 30-minute won Classic game, pays nothing", async () => {
    const b = await bot("classic@example.com");
    const r = await b.played(30, "classic", { log: oneMove(30) });
    console.log("R1: Classic, [START_FEN, e2e4] x30, won:", r.xp?.parts.map((p) => p.label), await b.got());
    expect(r.xp).toMatchObject({ none: "unchecked" });
  });
});

describe("R2: a boss battle's board is anything its bases say", () => {
  it("a board of 60 x e2e4 with a base at every ply (back to the start) is not a won boss battle", async () => {
    expect(checkSoloLog(basesBoard(30), { mode: "boss", won: true, ms: 30 * MIN })).toMatchObject({ ok: false });
  });
  it("...and through the API it pays nothing", async () => {
    const b = await bot("bases@example.com");
    const r = await b.played(30, "boss", { log: basesBoard(30), bossId: "pig" });
    console.log("R2: boss, a board of bases, won:", r.xp?.parts.map((p) => p.label), await b.got());
    expect(r.xp).toMatchObject({ none: "unchecked" });
  });
});

describe("R3: the audit's probe 1 again, with the PR's own test helper as the script's game", () => {
  it("four posts a day of soloLog(30, 'boss', true) earn nothing", async () => {
    const b = await bot("helper@example.com");
    for (let i = 0; i < 4; i++) await b.played(30, "boss", { log: soloLog(30, "boss", true), bossId: "pig" });
    const got = await b.got();
    console.log("R3: four fabricated boss wins (the test helper's knights + Scholar's mate):", got);
    expect(got).toEqual({ coins: 0, xp: 0, crates: 0, keys: 0 });
  });
});

describe("R4: a boss token in 10 seconds", () => {
  it("start, 11 seconds, finish with a 10-move made-up game: no token (it used to need 5 minutes)", async () => {
    const b = await bot("token@example.com");
    const { battle } = (await b.post("/api/boss/solo/start", {})) as { battle: string };
    await b.sql.run("UPDATE solo_battles SET started_at = started_at - ? WHERE user_id = ?", 11_000, b.me.id);
    const done = (await b.post("/api/boss/solo/finish", { battle, log: soloLog(10, "boss") })) as { counted: boolean; token: string | null };
    console.log("R4: start, 11 s, finish with soloLog(10):", done);
    expect(done.token).toBeNull();
  });
});

describe("R5: what the biggest record the check takes costs the Worker", () => {
  it("SOLO_CHECK's limits, replayed, in well under 100 ms of CPU", () => {
    // (Knights out and back: legal forever. 400 turns, 12 boards of 1,000 plies, 200 bases each at the board's start.)
    const shuffle = Array.from({ length: 1000 }, (_, i) => ["g1f3", "g8f6", "f3g1", "f6g8"][i % 4]!);
    const log: SoloLog = {
      turns: Array.from({ length: 400 }, () => [START_FEN, "g1f3"] as [string, string]),
      boards: Array.from({ length: 12 }, () => ({ history: shuffle, bases: Array.from({ length: 200 }, (_, k) => ({ ply: k * 4, fen: START_FEN })) })),
      side: "w",
    };
    const t = performance.now();
    const r = checkSoloLog(log, { mode: "boss", won: true, ms: 60 * MIN });
    const ms = performance.now() - t;
    console.log(`R5: the biggest record: ${JSON.stringify(log).length} bytes, checked in ${ms.toFixed(0)} ms:`, r);
    expect(ms).toBeLessThan(100);
  });
});

describe("R6: a refund pressed after the bank's dispute, then the dispute: not a chargeback", () => {
  it("spent coins stay spent and nothing counts, though our refund failed only because the charge was already disputed", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const T0 = Date.UTC(2026, 11, 2, 12, 0);
    const ann: User = await signInWithIdentity(sql, (await createGuest(sql, T0, "Player")).user, "email", "ann@example.com", {}, T0);
    expect(await answerBand(sql, ann.id, "18+", "US", T0)).toMatchObject({ ok: true });
    const pack = PAYMENTS.packs.find((p) => p.coins === 520)!;
    expect(await recordCheckout(sql, ann, pack.id, "cs_test_race000001", T0 - MIN, "US")).toMatchObject({ ok: true });
    await creditPurchase(sql, { id: "cs_test_race000001", paid: true, subtotalCents: pack.cents, taxCents: 0, currency: "usd", paymentIntent: "pi_race", cardCountry: "US" }, T0);
    expect(await buyItem(sql, ann.id, "king-storm", T0 + MIN)).toMatchObject({ ok: true });
    // The player opens a dispute at the bank (Stripe has it; our webhook hasn't run yet), then taps Refund: Stripe refuses a refund on
    // a disputed charge, so the seam fails and the row stays pending.
    expect(await refundCoins(sql, ann.id, await orderNumber("cs_test_race000001"), T0 + HOUR, async () => ({ ok: false }))).toMatchObject({ ok: true, sent: false });
    const cb = await chargeback(sql, { session: "cs_test_race000001" }, T0 + HOUR + MIN, "dp_1");
    const counts = await sql.first<{ chargebacks: number; coins: number }>("SELECT chargebacks, (SELECT coins FROM wallets WHERE user_id = users.id) AS coins FROM users WHERE id = ?", ann.id);
    console.log("R6: refund pressed after the dispute opened, then the dispute webhook:", cb, counts, `(the item bought with ${shopItem("king-storm")!.price} coins stays)`);
    expect(counts?.chargebacks).toBe(1);
  });
});

void DAY;
void XP;
