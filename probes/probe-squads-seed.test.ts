import { describe, expect, it } from "vitest";
import { SQUADS } from "@chessroyale/core";
import { coin, drawBracket, squadsRng } from "@chessroyale/chess/squads";
import { squadsLobby } from "./squads-fixture.ts";

/**
 * PROBE 1 (review/fable-squads): a player can work out the lobby's seed from the first vote, and with it every "random" draw of the
 * tournament: the bracket, every Pairs coin, the final's tie coin, the tiebreak coin, the timeout moves, the bots' picks.
 *
 * Why: the seed is 32 bits (squads-do.ts create: one Uint32), the generator is public (squadsRng in a public repo), and the "vote"
 * message hands every bot's vote time to the millisecond BEFORE it is cast (squads-lobby.ts voteView: `at: now + b.atMs`). Each time
 * is worth about 12.6 bits; the first three bots already single out one seed in 2^32.
 *
 * This test uses only what a seated client is sent ("lobby" and "vote"). To keep it quick it searches the 2^26 block the seed is in
 * and prints the rate, from which the whole 2^32 follows (measured here: 5 M seeds/s, so about 14 minutes of one core in this plain
 * JavaScript, under 4 on four workers, seconds natively); the first vote opens a whole Relay round before the first Pairs coin.
 *
 * Copy into packages/server/test/ on main and run: npx vitest run packages/server/test/probe-squads-seed.test.ts
 * It FAILS while the hole is open (the last expectations say the seed must not be recoverable).
 */

const SUFFIX = [..."|vote|mode|bots"].map((c) => c.charCodeAt(0));

/** squadsRng(seed, "vote", "mode", "bots") without building strings: the stream's mulberry32 state. */
function streamState(seed: number): number {
  let h = 2166136261;
  let div = 1;
  while (div * 10 <= seed) div *= 10;
  for (let d = div; d >= 1; d /= 10) h = Math.imul(h ^ (48 + (Math.floor(seed / d) % 10)), 16777619);
  for (const c of SUFFIX) h = Math.imul(h ^ c, 16777619);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Seeds in [from, to) whose bots' Mode votes (botModeVotes: lean, then per bot option, time, skip) match what the client saw. */
function search(from: number, to: number, seen: readonly (number | null)[], windowMs: number, skip: number): number[] {
  const out: number[] = [];
  for (let seed = from; seed < to; seed++) {
    let a = streamState(seed);
    const next = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next(); // the lobby's lean
    let ok = true;
    for (let i = 0; i < seen.length && ok; i++) {
      next(); // the option
      const at = Math.round((0.1 + 0.8 * next()) * windowMs);
      const skipped = next() < skip;
      ok = skipped ? seen[i] === null : seen[i] === at;
    }
    if (ok) out.push(seed);
  }
  return out;
}

describe("probe: the lobby's seed", () => {
  it("can't be worked out from what a client is sent in the first vote (FAILS: it can)", () => {
    const secret = 0x9e3779b1; // as crypto.getRandomValues(new Uint32Array(1)) would give
    const L = squadsLobby({ seed: secret });
    const me = L.join("Mallory");
    L.players.add(me);
    L.runUntil(() => !!L.last(me, "vote"), 120_000, "the first vote");

    // ---- From here on: only what the client was sent. ----
    const vote = L.last(me, "vote")!.vote;
    const lobby = L.last(me, "lobby")!.lobby;
    expect(vote.id).toBe("mode");
    const isBot = new Map(lobby.players.map((p) => [p.id, p.isBot]));
    const bots = lobby.squads.flatMap((sq) => sq.seats.filter((id) => isBot.get(id)));
    const at = new Map(vote.votes.map((v) => [v.playerId, v.at - vote.startsAt]));
    const seen = bots.map((id) => at.get(id) ?? null);
    // (Every bot's vote time is on the wire as the vote opens, most of them still in the future.)
    expect(vote.votes.filter((v) => v.at > vote.startsAt).length).toBeGreaterThan(20);

    const block = 2 ** 26;
    const from = Math.floor(secret / block) * block;
    const t0 = performance.now();
    const found = search(from, from + block, seen, SQUADS.voteSeconds * 1000, SQUADS.voteBotSkip);
    const perSecond = block / ((performance.now() - t0) / 1000);
    console.log(`seed search: ${(perSecond / 1e6).toFixed(1)} M seeds/s on one core; all 2^32 in about ${Math.round(2 ** 32 / perSecond)} s; candidates in this block: ${found.length}`);
    expect(found).toHaveLength(1);
    const recovered = found[0]!;

    // ---- What it buys: the bracket before it is drawn... ----
    const bracket = drawBracket(lobby.squads.map((sq) => sq.id), squadsRng(recovered, "bracket"));
    L.runUntil(() => L.core.record.phase === "bracket", 300_000, "the bracket");
    expect(L.last(me, "lobby")!.lobby.bracket.filter((b) => b.round === 0).map((b) => b.squads)).toEqual(bracket[0]!.map((b) => [...b.squads]));

    // ---- ...and every Pairs coin before the picks are made (whose pick will be played). ----
    const coins = () => L.all(me, "half").flatMap((h) => h.events.flatMap((e) => (e.kind === "pair" && e.coin !== null ? [{ key: h.key, e }] : [])));
    L.runUntil(() => coins().length >= 20, 3 * 3_600_000, "Pairs");
    const flips = coins();
    const right = flips.filter(({ key, e }) => coin(squadsRng(recovered, key, e.turn, e.half, e.board, "coin")) === e.coin).length;
    console.log(`Pairs coins predicted: ${right} of ${flips.length}`);
    expect(right).toBe(flips.length);

    // The property that should hold, and doesn't:
    expect(recovered, "a client recovered the lobby's seed from its first vote").not.toBe(L.core.record.seed);
  }, 600_000);
});
