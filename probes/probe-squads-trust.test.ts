import { describe, expect, it } from "vitest";
import { SQUADS_LOBBY } from "@chessroyale/core";
import { SQUADS_PROTOCOL, squadsLegalMoves, type PartyClientMessage } from "@chessroyale/chess/squads";
import { SQUADS_STARTED } from "../src/squads-lobby.ts";
import { PartyCore, newPartyRecord } from "../src/squads-party.ts";
import { squadsLobby } from "./squads-fixture.ts";

/**
 * PROBES 2-5 (review/fable-squads). Each test states the property a player would expect and FAILS while the hole is open.
 * Copy into packages/server/test/ on main and run: npx vitest run packages/server/test/probe-squads-trust.test.ts
 */

type Lobby = ReturnType<typeof squadsLobby>;

/** The worst-looking legal answer a device can give: one move only, scored as a sure win. (cleanTop accepts it: legal, in [0, 1].) */
const lie = (fen: string) => squadsLegalMoves(fen).at(-1)!;

/** Runs to round 1's first half and returns the first bot-work job `device` was sent. */
function firstJob(L: Lobby, device: string) {
  L.runUntil(() => L.all(device, "botWork").length > 0, 300_000, "bot work for the device");
  return L.all(device, "botWork")[0]!.jobs[0]!;
}

/** The move played on the job's board in the job's half ("<key>/<seq>/<board>"), as everyone was told. */
function played(L: Lobby, viewer: string, jobId: string) {
  const [key, seq, board] = jobId.split("/") as [string, string, string];
  L.runUntil(() => L.all(viewer, "half").some((h) => h.key === key && h.seq === Number(seq)), 120_000, "the half's end");
  const half = L.all(viewer, "half").find((h) => h.key === key && h.seq === Number(seq))!;
  const e = half.events.find((x) => x.kind === "relay" && x.board === Number(board));
  return e && e.kind === "relay" ? { move: e.move, player: e.player, missed: e.missed } : null;
}

describe("probe 2: bot work on players' devices", () => {
  it("one device's instant answer naming a single move doesn't decide a bot's move (FAILS: it does, after 400 ms)", () => {
    const L = squadsLobby({ serverEngine: true });
    const liar = L.join("Liar", { device: "computer" });
    const slow = L.join("Slow", { device: "phone" });
    // (Speed is self-reported, and breaks ties in which device gets a job.)
    L.core.message(liar, { t: "speed", nps: 1e12 });
    L.core.message(slow, { t: "speed", nps: 200_000 });
    const job = firstJob(L, liar);
    const blunder = lie(job.fen);
    L.core.message(liar, { t: "botTop", id: job.id, top: [{ move: blunder, expected: 1 }] });
    // The honest phone is still searching 250,000 nodes; nothing else is done.
    const out = played(L, liar, job.id)!;
    const isBot = L.last(liar, "lobby")!.lobby.players.find((p) => p.id === out.player)!.isBot;
    console.log(`job ${job.id}: bot ${out.player} played ${out.move}; the liar named ${blunder}; engine server asked ${L.server.length} times`);
    expect(isBot).toBe(true);
    expect(out.move, "the bot played the one move a single unchecked device named").not.toBe(blunder);
  });

  it("two devices of two parties that send the same made-up answer are never checked (FAILS: 'agreed', no server, no mark)", () => {
    const L = squadsLobby({ serverEngine: true });
    const a = L.join("Mallory", { device: "computer", userId: "u1" });
    const b = L.join("Mallory's other account", { device: "computer", userId: "u2" });
    for (const id of [a, b]) L.core.message(id, { t: "speed", nps: 1e12 });
    const job = firstJob(L, a);
    const blunder = lie(job.fen);
    for (const id of [a, b]) L.core.message(id, { t: "botTop", id: job.id, top: [{ move: blunder, expected: 1 }] });
    const [key, , board] = job.id.split("/") as [string, string, string];
    const how = L.core.match(key)!.half!.work[Number(board)]!.how;
    const out = played(L, a, job.id)!;
    console.log(`job ${job.id}: settled "${how}", bot played ${out.move} (named: ${blunder}); engine server asked ${L.server.length} times; unvouched: ${JSON.stringify(L.core.record.unvouched ?? {})}`);
    // Nothing notices: the answer counts as two people's, the engine server is never asked, no squad is marked as resting on its own word
    // (so placement coins and, once on, the Squads rank are paid in full), and no strike or fair-play record follows.
    expect(L.server.length + Object.keys(L.core.record.unvouched ?? {}).length + L.core.record.devices[a]!.strikes, "a made-up answer two colluding devices agree on is checked by something").toBeGreaterThan(0);
  });
});

describe("probe 3: a party seated just before the fill", () => {
  it("gets all its members in (FAILS: the ones a second late are refused, the party is split)", () => {
    const L = squadsLobby(); // fills 60 s after it opens
    L.join("Someone already waiting");
    L.advance(57_900); // the matchmaker may still seat here (joinable: more than 2 s to the fill)
    expect(L.core.reserve([{ size: 3, pass: "friends" }], 20_000)).toEqual([0]);
    L.join("Ann", { party: "friends" }); // the leader's app is quick
    L.advance(2_200); // her friends' "placed" message, socket and hello take 2 s
    const bo = L.core.connect(undefined, { name: "Bo", party: "friends", v: SQUADS_PROTOCOL });
    console.log(`Bo, 2.2 s after the party was seated: ${JSON.stringify(bo)}`);
    expect(bo).not.toMatchObject({ ok: false, message: SQUADS_STARTED });
  });
});

describe("probe 6: seats held for a party", () => {
  it("lapse when the party never comes, as a solo player's do (FAILS: they hold until the fill, so 8 unused passes shut the lobby)", () => {
    const L = squadsLobby();
    // Eight party tickets nobody follows (a Squads party's Cancel leaves its ticket in line: squads-party.ts stopSearch; one account may
    // sit in a party four times, so each asks for 4 seats).
    expect(L.core.reserve(Array.from({ length: 8 }, (_, i) => ({ size: 4, pass: `ghost${i}` })), 20_000)).toHaveLength(8);
    L.advance(40_000); // twice CAPACITY.queue.reservationMs; 20 s before the fill
    const seated = L.core.reserve([{ size: 1, pass: "" }], 20_000);
    const direct = L.core.connect(undefined, { name: "Real player", v: SQUADS_PROTOCOL });
    console.log(`40 s on, a real player: the matchmaker's reserve → ${JSON.stringify(seated)}; connecting → ${JSON.stringify(direct)}`);
    expect(seated).toEqual([0]);
  });
});

describe("probe 4: a Squads party's seats", () => {
  it("a member who closed the tab can come back on another device, or be removed (FAILS: 'This party is full.', and there is no kick)", () => {
    const sent: unknown[] = [];
    const core = new PartyCore(newPartyRecord("PARTY", 1_000), { now: () => 2_000, send: (_, m) => void sent.push(m) });
    const ids = ["u1", "u2", "u3", "u4"].map((userId) => {
      const r = core.connect(undefined, { name: userId, v: SQUADS_PROTOCOL, userId });
      if (!r.ok) throw new Error(r.message);
      return r.memberId;
    });
    core.disconnect(ids[3]!); // closed the tab; the seat's token stayed on that device
    core.message(ids[0]!, { t: "kick", id: ids[3]! } as PartyClientMessage); // the leader has no way to free the seat
    const back = core.connect(undefined, { name: "u4", v: SQUADS_PROTOCOL, userId: "u4" });
    const friend = core.connect(undefined, { name: "u5", v: SQUADS_PROTOCOL, userId: "u5" });
    console.log(`the same account back without the token: ${JSON.stringify(back)}; a fifth friend: ${JSON.stringify(friend)}; members: ${core.record.members.length}`);
    expect(back.ok || friend.ok, "the ghost seat can be taken back or freed").toBe(true);
  });
});

describe("probe 5: one socket's messages", () => {
  it("are limited in what they make the lobby do (FAILS: every 'sync' re-sends everything and stores the lobby, with no limit)", () => {
    const L = squadsLobby();
    const me = L.join("Flood");
    L.runUntil(() => L.core.allMatches().some((lm) => lm.state === "half"), 300_000, "round 1");
    L.clear(me);
    const n = 1_000;
    for (let i = 0; i < n; i++) L.core.message(me, { t: "sync" });
    const out = L.inbox.get(me) ?? [];
    const bytes = out.reduce((s, m) => s + JSON.stringify(m).length, 0);
    console.log(`${n} "sync" messages (9 bytes each) → ${out.length} messages back, ${(bytes / 1e6).toFixed(1)} MB; the Durable Object also stores the whole lobby record after each (squads-do.ts webSocketMessage → persist), and the lobby's alarm and everyone else's moves wait behind them`);
    expect(out.length, "replies to 1,000 identical sync messages").toBeLessThan(n);
    void SQUADS_LOBBY;
  });
});
