import { expect } from "@playwright/test";
import { pieceAt } from "@chessroyale/chess";
import { squadsLegalMoves } from "@chessroyale/chess/squads";
import { MODE_RANKS } from "@chessroyale/core";
import { skipReason, type FairMove } from "@chessroyale/anticheat";
import { localSql, test } from "./helpers.ts";
import { PartyClient, SquadsClient, guestCookie } from "./squads-client.ts";

/**
 * Squads through the real server (wrangler dev), headless: real sockets to the real matchmaker, party and lobby
 * objects (docs/areas/squads.md, "The server"). No screens yet (phase 3), so these talk the protocol directly, as the
 * screens will. Once per run (the server doesn't care which browser).
 */

const run = Date.now().toString(36).slice(-5);

test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "server only: once per run"));

test("a party of two: one code, the leader queues, both sit in one squad; bots fill the lobby after the queue's wait", async ({ baseURL }) => {
  test.setTimeout(120_000);
  const base = baseURL!;
  const [c1, c2] = await Promise.all([guestCookie(base), guestCookie(base)]);
  const res = await fetch(`${base}/api/squads/party?pool=party-${run}`, { method: "POST", headers: { cookie: c1 ?? "" } });
  expect(res.status).toBe(200);
  const { code } = (await res.json()) as { code: string };
  expect((await (await fetch(`${base}/api/squads/party/${code}`)).json()) as object).toMatchObject({ open: true, members: 0, state: "open" });
  const ann = new PartyClient(base, "Ann", c1);
  const bo = new PartyClient(base, "Bo", c2);
  await ann.join(code);
  await bo.join(code);
  await expect.poll(() => ann.party?.members.length).toBe(2);
  expect(ann.party!.leaderId).toBe(ann.memberId);
  // Only the leader queues.
  bo.send({ t: "queue" });
  ann.send({ t: "queue" });
  await expect.poll(() => bo.party?.placed?.lobby, { timeout: 20_000 }).toMatch(/^[A-Z2-9]{5}$/);
  const { lobby, pass } = bo.party!.placed!;
  const a = new SquadsClient({ base, name: "Ann", cookie: c1 });
  const b = new SquadsClient({ base, name: "Bo", cookie: c2 });
  await a.join(lobby, pass);
  await b.join(lobby, pass);
  expect(a.lobby!.phase).toBe("waiting");
  // MATCH_FILL_SECONDS (8 s here): bots take the other 30 seats; the party is one squad.
  await a.until(() => a.lobby?.phase !== "waiting", 30_000, "the fill");
  const squads = a.lobby!.squads;
  expect(squads).toHaveLength(8);
  const squadOf = (id: string) => squads.find((sq) => sq.seats.includes(id))!.id;
  expect(squadOf(a.playerId!)).toBe(squadOf(b.playerId!));
  expect(a.lobby!.players.filter((p) => p.isBot)).toHaveLength(30);
  // The votes come next, for everyone.
  await a.until(() => a.lobby?.phase === "vote", 15_000, "the votes");
  // Status for an old link or a reopened tab, as for Crowd's lobbies.
  expect((await (await fetch(`${base}/api/squads/lobby/${lobby}`)).json()) as object).toMatchObject({ open: true, phase: "vote" });
  expect((await fetch(`${base}/api/squads/lobby/ZZZZZ`)).status).toBe(404);
  // Leaving now: a bot takes the seat at once, and the socket closes.
  b.send({ t: "leave" });
  await expect.poll(() => b.closed).toBe(true);
  await a.until(() => !!a.lobby?.players.find((p) => p.id === b.playerId)?.left, 10_000, "Bo gone");
  for (const c of [a, b]) c.close();
  ann.close();
  bo.close();
});

test("a matchmade lobby records its Squads rank (mode ranks PR 4; a test server records it): two solos (two parties, one squad), one leaves mid-bracket: no other squad with a person, so no rank change and no mark; the results screen's answer", async ({ baseURL, page }) => {
  test.setTimeout(180_000);
  const base = baseURL!;
  // Two parties of one (a party alone in a lobby rests on its own devices' word, and isn't ranked), in one queue: one lobby, one squad.
  const solo = async (name: string) => {
    const cookie = (await guestCookie(base)) ?? "";
    const { code } = (await (await fetch(`${base}/api/squads/party?pool=rank-${run}`, { method: "POST", headers: { cookie } })).json()) as { code: string };
    const party = new PartyClient(base, name, cookie);
    await party.join(code);
    return { party, cookie };
  };
  const [ann, bo] = [await solo("Ann"), await solo("Bo")];
  ann.party.send({ t: "queue" });
  bo.party.send({ t: "queue" });
  await expect.poll(() => ann.party.party?.placed?.lobby, { timeout: 20_000 }).toMatch(/^[A-Z2-9]{5}$/);
  const lobby = ann.party.party!.placed!.lobby;
  await expect.poll(() => bo.party.party?.placed?.lobby, { timeout: 20_000 }).toBe(lobby);
  // Each one's Squads record is read as they take their seat; then the fill, the votes and the bracket (Ann leaves once it has begun).
  const a = new SquadsClient({ base, name: "Ann", cookie: ann.cookie });
  const b = new SquadsClient({ base, name: "Bo", cookie: bo.cookie });
  await a.join(lobby, ann.party.party!.placed!.pass);
  await b.join(lobby, bo.party.party!.placed!.pass);
  await a.until(() => a.lobby?.phase === "bracket", 120_000, "the bracket");
  a.send({ t: "leave" });
  await expect.poll(() => a.closed).toBe(true);
  // Written through the rank's path: her 5th with no rank points, no rank row, and no leave's mark (nothing to compare with, so not a
  // counted match, and only counted matches clear the window: #1252's review, F2).
  const me = ((await (await fetch(`${base}/api/me`, { headers: { cookie: ann.cookie } })).json()) as { user: { id: string } }).user.id;
  await expect
    .poll(() => localSql(page, "SELECT mode, placement, rp, ranked, rank_wait FROM results WHERE user_id = ? AND lobby = ?", me, lobby), { timeout: 20_000 })
    .toEqual([{ mode: "squads", placement: 5, rp: null, ranked: 0, rank_wait: null }]);
  expect(await localSql(page, "SELECT 1 FROM ranked_conduct WHERE user_id = ?", me)).toEqual([]);
  expect(await localSql(page, "SELECT games FROM ranked_modes WHERE user_id = ?", me)).toEqual([]);
  // The results screen's answer, beside its XP: not counted, "Placement 0/3".
  const answer = (await (await fetch(`${base}/api/xp?game=${lobby}`, { headers: { cookie: ann.cookie } })).json()) as { rank?: unknown };
  expect(answer.rank).toMatchObject({ mode: "squads", counted: false, rp: null, rank: { label: `Placement 0/${MODE_RANKS.squads.placements}` } });
  for (const c of [a, b]) c.close();
  ann.party.close();
  bo.party.close();
});

test("a test lobby straight at the final (SQUADS_TEST): its people play; Next round ends it; no rewards", async ({ baseURL }) => {
  test.setTimeout(180_000);
  const base = baseURL!;
  const cookie = await guestCookie(base);
  // (A small team clock, so the bots think for seconds, not tens of seconds. The normal starting position, whatever the Start vote
  // says, so no mate can come before ply 4: see the wait below.)
  const start = encodeURIComponent("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  const res = await fetch(`${base}/api/squads/lobby?start=final&clock=60,0,3,0&keep=30&fen=${start}`, { method: "POST", headers: { cookie: cookie ?? "" } });
  expect(res.status).toBe(200);
  const { code } = (await res.json()) as { code: string };
  const tess = new SquadsClient({ base, name: "Tess", cookie, play: true, thinkMs: [300, 800] });
  await tess.join(code);
  expect(tess.test).toBe(true);
  // It fills with bots a few seconds after it opens, votes, then only the final is played.
  await tess.until(() => tess.lobby?.phase === "bracket", 60_000, "the bracket");
  expect(tess.lobby!.bracket.filter((m) => m.round < 2).every((m) => m.state === "over")).toBe(true);
  await tess.until(() => tess.matches.get("r2m0")?.state === "half", 30_000, "the final's first half");
  const fin = tess.matches.get("r2m0")!;
  expect(fin.sides.some((s) => s.seats.includes(tess.playerId!))).toBe(true);
  // Two halves played (each side's picks and the reveal), then the test control. Not more: the final is one board, so a mate on it
  // ends the match at once (how "boards"), the lobby goes to its results and the team clocks go with it. Tess picks at random, so
  // the fool's mate (ply 4) can come; waiting for ply 4 failed that way (Nov 26 d68874aa, Dec 7 #1324: "clocks [null ×8]; lobby
  // results; final show at ply 4, {"winner":0,"points":[1,0],"how":"boards"}"). From the normal start, two more halves must be
  // played before any mate, each one seconds of picks.
  await tess.until(() => (tess.matches.get("r2m0")?.boards[0]?.ply ?? 0) >= 2, 120_000, "two moves in the final");
  const why = () => `clocks ${JSON.stringify(tess.clocks.map((c) => c.key))}; lobby ${tess.lobby?.phase}; final ${tess.matches.get("r2m0")?.state} at ply ${tess.matches.get("r2m0")?.boards[0]?.ply}, ${JSON.stringify(tess.matches.get("r2m0")?.result ?? null)}; closed ${tess.closed}`;
  expect(tess.matches.get("r2m0")?.result ?? null, why()).toBeNull();
  // Every squad's team clock reaches everyone; the finalists' are the final's.
  expect(tess.clocks, why()).toHaveLength(8);
  expect(tess.clocks.filter((c) => c.key === "r2m0"), why()).toHaveLength(2);
  tess.send({ t: "nextRound" });
  await tess.until(() => tess.lobby?.phase === "results", 15_000, "the results");
  // Next round ended the live final (decided by material), not a mate of its own.
  expect(tess.matches.get("r2m0")?.result?.how, why()).toBe("admin");
  expect(tess.results).not.toBeNull();
  expect(tess.placed).toMatchObject({ coins: 0, crates: 0, recorded: false });
  tess.close();
});

test("fair play (Dec 2): a real lobby's picks are judged on another player's device and written with the player's result; the review page shows the match as squads", async ({ baseURL, page }) => {
  test.setTimeout(7 * 60_000);
  const base = baseURL!;
  const [ca, cb] = await Promise.all([guestCookie(base), guestCookie(base)]);
  const res = await fetch(`${base}/api/squads/party?pool=fair-${run}`, { method: "POST", headers: { cookie: ca ?? "" } });
  const { code } = (await res.json()) as { code: string };
  const party = new PartyClient(base, "Ann", ca);
  await party.join(code);
  party.send({ t: "queue" });
  await expect.poll(() => party.party?.placed?.lobby, { timeout: 20_000 }).toMatch(/^[A-Z2-9]{5}$/);
  const { lobby, pass } = party.party!.placed!;
  // One engine on both devices (any two honest devices answer alike): Ann plays its best every time; Bo, alone in his own party, plays
  // too (so no half waits out his clock) and does the lobby's work (the bots', and the judge's of Ann's picks). He sits in Ann's squad
  // (people end up with people) and picks what she picks, so he picks after her (bots take a second or more): a teammate's same pick
  // made first is never counted, and in Pairs she would lose about half her picks to his.
  const top = async (fen: string, n: number) => [...squadsLegalMoves(fen)].sort().slice(0, n).map((move, i) => ({ move, expected: 0.6 - i * 0.02 }));
  const ann = new SquadsClient({ base, name: "Ann", cookie: ca, play: true, engine: { topMoves: top }, thinkMs: [300, 600] });
  const bo = new SquadsClient({ base, name: "Bo", cookie: cb, play: true, engine: { topMoves: top }, thinkMs: [1200, 1600] });
  await ann.join(lobby, pass);
  await bo.join(lobby);
  // Whether the game will count one of her picks (core's skipReason on the pick as her device saw it). The bots' Start vote is the luck
  // of the lobby: a normal start puts her first picks in the book (CI, Dec 2: plies 1, 4 and 6, none counted), so she plays until one
  // is past it, with a choice of moves, no block in effect on its board, and no capture (any capture may be a recapture, which with
  // no crowd never counts).
  const counts = (p: { fen: string; move: string; blocked: boolean }) => {
    const [, side, , , , full] = p.fen.split(" ");
    const legal = squadsLegalMoves(p.fen).length;
    const ply = (Math.max(1, Number(full) || 1) - 1) * 2 + (side === "b" ? 1 : 0);
    const capture = !!pieceAt(p.fen, p.move.slice(2, 4));
    const m: FairMove = { ply, fen: p.fen, move: p.move, best: p.move, loss: 0, bestExp: 0.6, near: 1, gap: legal > 1 ? 2 : null, crowd: 0, crowdFound: 0, thinkMs: 0, away: 0, legal, ...(capture ? { recapture: true } : {}), ...(p.blocked ? { power: true } : {}) };
    return skipReason(m) === null;
  };
  // Three halves played with her pick in them, one the game counts (about 25 s of the lobby's time each, after a minute of votes), and
  // she resigns the moment that half is played. Unless the half's bot work on her board had its numbers (a bot partner's), its pick is
  // still with Bo's device as her result is queued, which waits for it (SQUADS_LOBBY.fairHoldMs; its own guard is the unit test "a result
  // waits while its person still has picks with the judge").
  await ann.until(() => ann.picks.length >= 3 && ann.picks.some(counts), 300_000, "three halves with Ann's pick played, one the game counts");
  ann.send({ t: "leave" });
  const me = (await (await fetch(`${base}/api/me`, { headers: { cookie: ca ?? "" } })).json()) as { user: { id: string } };
  const rows = () => localSql<{ lobby: string; mode: string; moves: string }>(page, "SELECT lobby, mode, moves FROM fairplay_matches WHERE user_id = ?", me.user.id);
  // (Past the hold itself, 18 s since Dec 17, with room: a device that never answered would have her row wait that long.)
  await expect.poll(async () => (await rows()).length, { timeout: 30_000 }).toBe(1);
  const [row] = await rows();
  const moves = JSON.parse(row!.moves) as FairMove[];
  expect([row!.lobby, row!.mode]).toEqual([lobby, "squads"]);
  expect(moves.length).toBeGreaterThanOrEqual(3);
  // The engine's best every time, read with no crowd (her teammates aren't one), its numbers from the devices': the second move 2 points
  // behind it, or none where there's one legal move (a forced move, never counted).
  for (const m of moves) expect(m).toMatchObject({ move: m.best, loss: 0, bestExp: 0.6, gap: m.legal > 1 ? 2 : null, crowd: 0, crowdFound: 0, legal: squadsLegalMoves(m.fen).length });
  const detail = await page.request.get(`/api/admin/fairplay/cases/${me.user.id}`, { headers: { authorization: "Bearer e2e-review-token-0123456789" } });
  expect(detail.status()).toBe(200);
  const body = (await detail.json()) as { matches: { lobby: string; mode: string; moves: { counted: boolean; moveNo: string; skip: string | null }[] }[] };
  expect(body.matches[0]).toMatchObject({ lobby, mode: "squads" });
  const why = body.matches[0]!.moves.map((m) => `${m.moveNo} ${m.skip ?? "counted"}`).join(", ");
  expect(body.matches[0]!.moves.some((m) => m.counted), why).toBe(true);
  for (const c of [ann, bo]) c.close();
  party.close();
});
