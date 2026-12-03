import { describe, expect, it } from "vitest";
import { rankView } from "@chessroyale/core";
import type { Color, DuelPlayerView } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { caseOf, reportPlayer, setCase } from "../src/fairplay.ts";
import { recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { DuelCore, newDuelRecord, type DuelIO } from "../src/duel-room.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The ranked audit's probes (review/fable-ranked, Dec 3), each now a test of its fix (docs/decisions/2026-12-03-ranked-*.md).
 */
const T0 = 1_800_000_000_000;
async function signedInUser(sql: Sql, name: string) {
  const g = await createGuest(sql, T0, name);
  return signInWithIdentity(sql, g.user, "email", `${name}@example.com`, {}, T0);
}

describe("probe 1: an account in review is no rank-point faucet, and strangers' reports can't put it there", () => {
  it("two throwaways' reports open a watch only; in review, 50 thrown games move both ranks and don't carry a Paragon player to the top tiers", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const friend = (await createGuest(sql, T0, "Friend")).user;
    const held = (await createGuest(sql, T0, "Held")).user;
    // The friend: an established 1500 at Paragon V - 25. The other: a 2400 that played like an engine.
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 100, 50, 50, 0, 1225, ?)", friend.id, T0);
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 2400, 60, 100, 90, 10, 0, 2800, ?)", held.id, T0);
    // Two throwaway accounts that never played it report it for cheating: kept, a watch, no review.
    for (const name of ["alt1", "alt2"]) {
      const alt = await signedInUser(sql, name);
      expect(await reportPlayer(sql, alt, held.id, "Cheating", null, T0 + 1)).toMatchObject({ ok: true });
    }
    expect((await caseOf(sql, held.id))?.status).toBe("watch");
    // In review all the same (detection, or a person): its games count as anyone's.
    await setCase(sql, held.id, "review", "detection", "test", T0 + 2);
    for (let i = 0; i < 50; i++) {
      const g: FinishedDuel = {
        id: `P${i}`,
        players: { w: friend.id, b: held.id },
        control: "blitz",
        result: "1-0",
        reason: "resign",
        moves: Array.from({ length: 20 }, () => "e2e4"),
        times: Array.from({ length: 20 }, () => 1500),
        startedAt: T0 + i * 600_000,
        endedAt: T0 + i * 600_000 + 300_000,
      };
      await recordDuel(sql, g);
    }
    const f = await sql.first<{ ladder: number; rating: number; games: number }>("SELECT ladder, rating, games FROM ranked_1v1 WHERE user_id = ?", friend.id);
    const h = await sql.first<{ ladder: number; rating: number; games: number }>("SELECT ladder, rating, games FROM ranked_1v1 WHERE user_id = ?", held.id);
    console.log(`friend: ${rankView({ games: f!.games, ladder: f!.ladder }).label} (ladder ${f!.ladder}); the reviewed account: ladder ${h!.ladder}, hidden ${Math.round(h!.rating)}`);
    // The reviewed account lost 50 games, and they count.
    expect(h!.games).toBe(150);
    expect(h!.ladder).toBeLessThan(2800);
    expect(h!.rating).toBeLessThan(2400);
    // 50 thrown games don't put the friend at the top tiers' floor (2800). Before: about 2868.
    expect(f!.ladder).toBeLessThan(2800);
  });
});

describe("probe 2: Cancel after the code was delivered, having looked at the opponent, is a dodge", () => {
  const player = (uid: string, name: string): DuelPlayerView => ({ uid, name, look: null, rank: rankView(null) });
  const game = (town: boolean) => {
    let now = T0;
    const conn: Record<Color, boolean> = { w: false, b: false };
    const io: DuelIO = { now: () => now, send: () => undefined, connected: (c) => conn[c] };
    const record = newDuelRecord("ABCDE", now, { w: player("attacker", "Picky"), b: player("victim", "Strong Player") }, { town });
    return { record, core: () => new DuelCore(record, io), conn, later: (ms: number) => (now += ms) };
  };

  it("a player who was told the game's code, read it as a watcher (now refused for a player) and cancelled is charged a dodge", () => {
    const { record, core, conn, later } = game(true);
    // The queue answered the attacker's ask with the code (Matchmaker.told -> DuelGame.delivered).
    core().delivered("w");
    // The victim connects and waits on the versus stage.
    conn.b = true;
    core().connect("b");
    // A watcher's view (another account's: the game's own players are refused, duel-do.ts) names the opponent.
    later(2_000);
    expect((core().welcomeWatcher() as { game: { players: Record<Color, DuelPlayerView> } }).game.players.b.name).toBe("Strong Player");
    // They don't like the pairing: the queue's Cancel.
    later(1_000);
    core().cancelled("w");
    expect(core().end).toMatchObject({ result: "aborted", reason: "abort", by: "w" });
    expect(record.excused).toBeUndefined();
    expect(record.conduct).toEqual({ w: "dodge" });
    expect(core().toRecord()).toBe(true);
  });

  it("pressed before the code reached them (never told, never connected): called off, nobody's dodge, as before", () => {
    const { record, core, conn } = game(false);
    conn.b = true;
    core().connect("b");
    core().cancelled("w");
    expect(record.excused).toBe(true);
    expect(record.conduct).toEqual({});
  });
});
