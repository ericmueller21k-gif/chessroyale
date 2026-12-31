import { describe, expect, it, vi } from "vitest";
import { Chess } from "chess.js";
import { emptyStats, gameStats, type GameStats } from "@chessroyale/core";
import type { BoardRound } from "@chessroyale/chess";
import type { SquadsEvent } from "@chessroyale/chess/squads";
import { createGuest, ensureSchema, recordResult, type Sql } from "../src/accounts.ts";
import { applyOp, ledgerAccount, leg, newId } from "../src/ledger.ts";
import { payHeldGames } from "../src/held-pay.ts";
import { lockPool } from "../src/fairplay-pool.ts";
import { setCase } from "../src/fairplay.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { recordDuel, recordEventGame, type FinishedDuel } from "../src/ranked.ts";
import { etchingsOf } from "../src/scoresheets-store.ts";
import { duelCounts, noteCrowdRound, noteSquadsHalf } from "../src/scoresheets-count.ts";
import { Lobby, lobbyEtch } from "../src/lobby-do.ts";
import { squadsEtch } from "../src/squads-do.ts";
import { squadsEtchPeople, type SquadsRecord, type SquadsReward } from "../src/squads-lobby.ts";
import { newLobbyRecord } from "../src/lobby.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * Scoresheets' counting at a match's end (Dec 17; docs/areas/scoresheets.md): a 1 v 1's sides from the game's own moves in the game's
 * own write, once; a crowd's picks the crowd played and a Squads player's own moves, kept as they're played and counted with the
 * result; which games count; the pool counting as anyone's, the lock's counts held (Dec 31); a person's ban taking them back.
 */
const T0 = 1_800_000_000_000;
const MIN = 60_000;

/** A PGN's moves as UCI. */
const uci = (pgn: string) => {
  const c = new Chess();
  for (const san of pgn.replace(/\d+\./g, " ").split(/\s+/).filter(Boolean)) c.move(san);
  return c.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));
};
// Teed vs Delmar, 1896: White sacrifices the queen with check (7.Qxh5+), Black's rook takes it, 8.Bg6#.
const TEED = uci("1.d4 f5 2.Bg5 h6 3.Bf4 g5 4.Bg3 f4 5.e3 h5 6.Bd3 Rh6 7.Qxh5+ Rxh5 8.Bg6#");

async function setup() {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const a = (await createGuest(sql, T0, "Ann")).user;
  const b = (await createGuest(sql, T0, "Bob")).user;
  return { sql, db, a: a.id, b: b.id };
}
/** A worn copy of `user`'s with these etchings on it (by etching id, slots from 1), as the forge would leave it. */
async function wearing(sql: Sql, user: string, etchings: string[], slot = "weapon", def = "candy-cane") {
  const me = (await ledgerAccount(sql, user))!;
  const id = newId(9);
  await applyOp(sql, me, { id: `test-item:${id}`, reason: "test", now: T0 - MIN, legs: [leg.item(user, { id, def, color: "red", blemish: 1, seed: 1, fischer: false }, "winter-1", T0 - MIN)] });
  await sql.run("INSERT INTO equipped_items (user_id, slot, item_id) VALUES (?, ?, ?)", user, slot, id);
  for (const [i, e] of etchings.entries()) await sql.run("INSERT INTO etchings (id, item_id, etching, slot, tier, made_at) VALUES (?, ?, ?, ?, 'gold', ?)", newId(9), id, e, i, T0);
  return id;
}
const counts = async (sql: Sql, user: string, item: string) => Object.fromEntries(((await etchingsOf(sql, user))[item] ?? []).map((e) => [e.etching, [e.count, e.moves, e.checks]]));
const duel = (w: string, b: string, patch: Partial<FinishedDuel> = {}): FinishedDuel => ({
  id: `G${newId(4)}`,
  players: { w, b },
  control: "blitz",
  result: "1-0",
  reason: "checkmate",
  moves: TEED,
  times: TEED.map(() => 1500),
  startedAt: T0,
  endedAt: T0 + 6 * MIN,
  ...patch,
});

describe("a 1 v 1 (ranked, and the Weekly Cup)", () => {
  it("each side's own moves and the result land on what they wear, in the game's own write, once", async () => {
    const { sql, a, b } = await setup();
    const ann = await wearing(sql, a, ["mates", "wins", "bishops-mitre"]);
    const bob = await wearing(sql, b, ["queens-by-rook", "wins", "pawns"]);
    const g = duel(a, b);
    await recordDuel(sql, g, g.endedAt);
    await recordDuel(sql, g, g.endedAt);
    expect(await counts(sql, a, ann)).toEqual({ mates: [1, 0, 0], wins: [1, 0, 0], "bishops-mitre": [0, 5, 1] });
    expect(await counts(sql, b, bob)).toEqual({ "queens-by-rook": [1, 0, 0], wins: [0, 0, 0], pawns: [0, 0, 0] });
    expect(duelCounts(g).w["pawns-by-queen"]).toEqual({ count: 1, moves: 0, checks: 0 });
  });
  it("an aborted game counts nothing; a Weekly Cup game counts, once", async () => {
    const { sql, a, b } = await setup();
    const ann = await wearing(sql, a, ["mates"]);
    await recordDuel(sql, duel(a, b, { result: "aborted", moves: [] }));
    expect(await counts(sql, a, ann)).toEqual({ mates: [0, 0, 0] });
    const g = { ...duel(a, b), event: { id: "ev1", round: 1, rounds: 5, board: 1 } };
    await recordEventGame(sql, g);
    await recordEventGame(sql, g);
    expect(await counts(sql, a, ann)).toEqual({ mates: [1, 0, 0] });
  });
  it("a locked player's counts are held for the etchings worn then, and added once the case is decided; their opponent's count as ever", async () => {
    const { sql, a, b } = await setup();
    const ann = await wearing(sql, a, ["mates"]);
    const bob = await wearing(sql, b, ["queens-by-rook"]);
    await setCase(sql, a, "pool", "detection", "test", T0 - MIN);
    await lockPool(sql, a, T0 - MIN);
    await recordDuel(sql, duel(a, b));
    expect(await counts(sql, a, ann)).toEqual({ mates: [0, 0, 0] });
    expect(await counts(sql, b, bob)).toEqual({ "queens-by-rook": [1, 0, 0] });
    await setCase(sql, a, "watch", "admin:someone@example.com", "a person looked", T0 + 10 * MIN);
    // (Taken off since: the count was for what they wore then.)
    await sql.run("DELETE FROM equipped_items WHERE user_id = ?", a);
    for (const k of [11, 12]) await payHeldGames(sql, T0 + k * MIN, 100_000);
    expect(await counts(sql, a, ann)).toEqual({ mates: [1, 0, 0] });
  });
  it("a pooled player counts as anyone; a person's ban takes back what their games added, wherever the copy is; nothing after it", async () => {
    const { sql, a, b } = await setup();
    const ann = await wearing(sql, a, ["mates"]);
    const bob = await wearing(sql, b, ["queens-by-rook"]);
    await setCase(sql, a, "pool", "detection", "test", T0 - MIN);
    await recordDuel(sql, duel(a, b));
    expect(await counts(sql, a, ann)).toEqual({ mates: [1, 0, 0] });
    expect(await counts(sql, b, bob)).toEqual({ "queens-by-rook": [1, 0, 0] });
    await setCase(sql, a, "banned", "admin:someone@example.com", "engine", T0 + 10 * MIN);
    expect(await counts(sql, a, ann)).toEqual({ mates: [0, 0, 0] });
    expect(await counts(sql, b, bob)).toEqual({ "queens-by-rook": [1, 0, 0] });
    // (Any ban takes them back, evasion's too: the review of #1441, L3.)
    await recordDuel(sql, duel(a, b, { endedAt: T0 + 15 * MIN }));
    expect(await counts(sql, b, bob)).toEqual({ "queens-by-rook": [2, 0, 0] });
    await setCase(sql, b, "banned", "evasion", "signed in with the email of a banned account", T0 + 16 * MIN);
    expect(await counts(sql, b, bob)).toEqual({ "queens-by-rook": [0, 0, 0] });
    // (Banned: a game finished after the ban counts nothing for them; their opponent's still counts.)
    await recordDuel(sql, duel(a, b, { endedAt: T0 + 20 * MIN }));
    expect(await counts(sql, a, ann)).toEqual({ mates: [0, 0, 0] });
    expect(await counts(sql, b, bob)).toEqual({ "queens-by-rook": [0, 0, 0] });
    const c = (await createGuest(sql, T0, "Cy")).user.id;
    const cy = await wearing(sql, c, ["queens-by-rook"]);
    await recordDuel(sql, duel(a, c, { endedAt: T0 + 30 * MIN }));
    expect(await counts(sql, a, ann)).toEqual({ mates: [0, 0, 0] });
    expect(await counts(sql, c, cy)).toEqual({ "queens-by-rook": [1, 0, 0] });
  });
});

describe("a crowd's match (50 v 50, raids, Classic)", () => {
  const round = (fenBefore: string, played: string, picks: Record<string, string>, extra: Partial<BoardRound> = {}): BoardRound =>
    ({ boardId: 0, fenBefore, playerIds: Object.keys(picks), result: { players: Object.entries(picks).map(([playerId, move]) => ({ playerId, move })), playedMove: played }, scored: [], bestMove: played, ...extra }) as unknown as BoardRound;
  const fen = "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
  it("only the people whose pick the crowd played get it; not the God King's, a timeout's or a Last Stand's", () => {
    const stats: Record<string, GameStats> = {};
    const people = (id: string) => id !== "bot";
    noteCrowdRound(stats, [round(fen, "e4d5", { p1: "e4d5", p2: "e4d5", p3: "g1f3", bot: "e4d5" })], people);
    noteCrowdRound(stats, [round(fen, "e4d5", { p1: "e4d5" }, { king: true }), round(fen, "e4d5", { p1: "e4d5" }, { lastStand: { move: "e4d5", loss: 1, bar: 1 } })], people);
    expect(Object.keys(stats).sort()).toEqual(["p1", "p2"]);
    expect(stats.p1!.takenWith).toEqual({ "pawn:pawn": 1 });
  });
  const rec = (patch: Partial<LobbyRecord> = {}) =>
    ({
      code: "ABCDE",
      createdAt: T0,
      auto: { filledAt: T0 },
      humans: [{ id: "p1" }, { id: "p2" }],
      left: [],
      accounts: { p1: "u1", p2: "u2" },
      overrides: { mode: "crowd" },
      etch: { p1: gameStats([{ piece: "p", captured: "p" }]) },
      ...patch,
    }) as unknown as LobbyRecord;
  const res = (patch: object = {}) => ({ playerId: "p1", result: { teamWon: true, placement: 1, ...patch } }) as unknown as Parameters<typeof lobbyEtch>[1];
  it("counts in a matchmade lobby with another person: the picks, a win, and a raid won is a boss beaten", () => {
    expect(lobbyEtch(rec(), res())).toEqual({ game: `ABCDE:${T0}`, counts: { wins: { count: 1, moves: 0, checks: 0 }, "by-pawn": { count: 1, moves: 0, checks: 0 }, pawns: { count: 1, moves: 0, checks: 0 }, pieces: { count: 1, moves: 0, checks: 0 }, "pawns-by-pawn": { count: 1, moves: 0, checks: 0 } } });
    const raid = lobbyEtch(rec({ overrides: { mode: "crowd", raid: true } } as Partial<LobbyRecord>), res());
    expect(raid?.counts.bosses).toEqual({ count: 1, moves: 0, checks: 0 });
    expect(lobbyEtch(rec(), res({ teamWon: false }))?.counts.wins).toBeUndefined();
    expect(lobbyEtch(rec(), res({ abandoned: true }))?.counts.wins).toBeUndefined();
  });
  it("a drawn 50 v 50 or raid is no win and no boss beaten, for its first place too; Classic's first place wins", () => {
    const drawn = res({ teamWon: null, placement: 1 });
    expect(lobbyEtch(rec(), drawn)?.counts.wins).toBeUndefined();
    // (Their moves in it still count.)
    expect(lobbyEtch(rec(), drawn)?.counts.pawns).toEqual({ count: 1, moves: 0, checks: 0 });
    const raid = lobbyEtch(rec({ overrides: { mode: "crowd", raid: true } } as Partial<LobbyRecord>), drawn);
    expect(raid?.counts.wins).toBeUndefined();
    expect(raid?.counts.bosses).toBeUndefined();
    expect(lobbyEtch(rec({ overrides: { mode: "classic" } } as Partial<LobbyRecord>), drawn)?.counts.wins).toEqual({ count: 1, moves: 0, checks: 0 });
    expect(lobbyEtch(rec({ overrides: { mode: "classic" } } as Partial<LobbyRecord>), res({ teamWon: null, placement: 2 }))?.counts.wins).toBeUndefined();
  });
  it("never a private lobby, a party's, a test's, one on one device's word, one person alone, or no result", () => {
    expect(lobbyEtch(rec({ auto: undefined }), res())).toBeUndefined();
    expect(lobbyEtch(rec({ party: {} } as Partial<LobbyRecord>), res())).toBeUndefined();
    expect(lobbyEtch(rec({ overrides: { mode: "crowd", tested: true } } as Partial<LobbyRecord>), res())).toBeUndefined();
    expect(lobbyEtch(rec({ unvouched: "host scored" }), res())).toBeUndefined();
    expect(lobbyEtch(rec({ humans: [{ id: "p1" }], accounts: { p1: "u1" } } as unknown as Partial<LobbyRecord>), res())).toBeUndefined();
    expect(lobbyEtch(rec({ humans: [{ id: "p1" }, { id: "p2" }], accounts: { p1: "u1", p2: "u1" } } as unknown as Partial<LobbyRecord>), res())).toBeUndefined();
    expect(lobbyEtch(rec(), res({ noResult: true }))).toBeUndefined();
  });
  it("recordResult writes a lobby's counts only with its row, once", async () => {
    const { sql, a, b } = await setup();
    const ann = await wearing(sql, a, ["pawns"]);
    const row = { mode: "crowd" as const, online: true, placement: 1, players: 100, lobby: "ABCDE" };
    const etch = { game: `ABCDE:${T0}`, counts: { pawns: { count: 2, moves: 0, checks: 0 } } };
    await recordResult(sql, a, row, T0 + MIN, { since: T0 }, undefined, etch);
    await recordResult(sql, a, row, T0 + 2 * MIN, { since: T0 }, undefined, etch);
    expect(await counts(sql, a, ann)).toEqual({ pawns: [2, 0, 0] });
    // (Bo wears nothing etched: nothing for him.)
    await recordResult(sql, b, row, T0 + MIN, { since: T0 }, undefined, etch);
    expect(await sql.first("SELECT COUNT(*) AS n FROM etching_games")).toEqual({ n: 1 });
  });
});

describe("Squads", () => {
  const fen = "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
  const before = { boards: [{ fen }] } as never;
  it("a relay's player, a pair's pick that played, a vote's voters for the move played; never a miss or a timeout's", () => {
    const stats: Record<string, GameStats> = {};
    const ev = (e: object) => ({ turn: 1, half: "w", board: 0, side: 0, ...e }) as unknown as SquadsEvent;
    noteSquadsHalf(
      stats,
      before,
      [
        ev({ kind: "relay", player: "r1", move: "e4d5", missed: false }),
        ev({ kind: "relay", player: "r2", move: "e4d5", missed: true }),
        ev({ kind: "pair", players: ["a1", "a2"], picks: ["e4d5", "g1f3"], missed: [false, false], same: false, token: null, coin: 0, move: "e4d5" }),
        ev({ kind: "vote", players: ["v1", "v2", "v3"], picks: ["e4d5", "e4d5", null], tally: [], tied: [], coin: null, random: false, move: "e4d5" }),
        ev({ kind: "vote", players: ["v4"], picks: [null], tally: [], tied: [], coin: null, random: true, move: "e4d5" }),
      ],
      (id) => id !== "v2",
    );
    expect(Object.keys(stats).sort()).toEqual(["a1", "r1", "v1"]);
  });
  it("never a seat a bot played this half: a no-show's bot plays under the seat's id (the review of #1441, M1)", () => {
    const stats: Record<string, GameStats> = {};
    const ev = (player: string) => ({ kind: "relay", turn: 1, half: "w", board: 0, side: 0, player, move: "e4d5", missed: false }) as unknown as SquadsEvent;
    const people = squadsEtchPeople({ humans: [{ id: "here" }, { id: "idle" }] } as unknown as SquadsRecord, new Set(["idle"]));
    noteSquadsHalf(stats, before, [ev("here"), ev("idle"), ev("bot")], people);
    expect(Object.keys(stats)).toEqual(["here"]);
  });
  const sq = (patch: Partial<SquadsRecord> = {}) =>
    ({
      code: "SQUAD",
      createdAt: T0,
      auto: true,
      squads: [
        { id: 1, players: [{ id: "p1", partyId: "x", replacedByBot: false }] },
        { id: 2, players: [{ id: "q1", partyId: "y", replacedByBot: false }] },
      ],
      etch: { p1: emptyStats() },
      ...patch,
    }) as unknown as SquadsRecord;
  const reward = (patch: Partial<SquadsReward> = {}) => ({ playerId: "p1", userId: "u1", squadId: 1, placement: 1, coins: 0, crates: 0, recorded: true, ...patch }) as SquadsReward;
  it("counts a matchmade lobby's win with another squad's person; never a test, a lone squad, or its own devices' word", () => {
    expect(squadsEtch(sq(), reward())?.counts).toEqual({ wins: { count: 1, moves: 0, checks: 0 } });
    expect(squadsEtch(sq(), reward({ placement: 2 }))).toBeUndefined();
    expect(squadsEtch(sq({ auto: undefined }), reward())).toBeUndefined();
    expect(squadsEtch(sq({ testUsed: true }), reward())).toBeUndefined();
    expect(squadsEtch(sq({ unvouched: { 1: "alone" } }), reward())).toBeUndefined();
    expect(squadsEtch(sq({ squads: [{ id: 1, players: [{ id: "p1", partyId: "x", replacedByBot: false }] }, { id: 2, players: [{ id: "b", partyId: null, replacedByBot: false }] }] } as never), reward())).toBeUndefined();
  });
});

describe("the lobby's counted picks are stored apart (the review of #1441, L1)", () => {
  it("under their own key, only when a round added to them, never in the lobby's own record; read back on a restart", async () => {
    const store = new Map<string, unknown>();
    const ctx = {
      storage: {
        get: async (k: string) => store.get(k),
        list: async () => new Map(),
        put: async (k: string | Record<string, unknown>, v?: unknown) => {
          for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) store.set(key, JSON.parse(JSON.stringify(val)));
        },
        setAlarm: async () => undefined,
        deleteAlarm: async () => undefined,
        deleteAll: async () => store.clear(),
      },
      getWebSockets: () => [],
      waitUntil: () => undefined,
      blockConcurrencyWhile: (fn: () => Promise<unknown>) => fn(),
    };
    type Inner = { store(r: LobbyRecord): Promise<void>; record: LobbyRecord | null };
    const lobby = new Lobby(ctx as never, {} as never) as unknown as Inner;
    const rec = { ...newLobbyRecord("ABCDE", T0), etch: { p1: emptyStats() }, etchV: 1 };
    await lobby.store(rec);
    expect(store.get("etch")).toEqual({ p1: emptyStats() });
    expect((store.get("lobby") as LobbyRecord).etch).toBeUndefined();
    // Not again until a round adds to it.
    store.delete("etch");
    await lobby.store(rec);
    expect(store.has("etch")).toBe(false);
    await lobby.store({ ...rec, etchV: 2 });
    expect(store.has("etch")).toBe(true);
    const again = new Lobby(ctx as never, {} as never) as unknown as Inner;
    await new Promise((r) => setTimeout(r, 0));
    expect(again.record?.etch).toEqual({ p1: emptyStats() });
  });
});
