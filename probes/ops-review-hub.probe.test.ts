/**
 * Ops review probe 2 (review/fable-ops): what one call costs the one live hub (LiveHub, "global"), which is one thread for everyone:
 * presence, the live line, every lobby's report, the global chat, the town's chat, every town pawn's beat, the park tables and the
 * Hidden Boss's room. Read-only on the code under review: it imports its pure classes and times them.
 *
 * Run from a checkout of main: copy this file to packages/server/test/, then
 *   npx vitest run packages/server/test/ops-review-hub.probe.test.ts
 * It prints its numbers; the numbers are the result. CPU times are this machine's (a Durable Object's core is no faster).
 */
import { describe, it } from "vitest";
import { TOWN_AFK, type ItemLook } from "@chessroyale/core";
import { LiveBoard, type LobbySummary } from "../src/live.ts";
import { TownHere } from "../src/town-here.ts";

const say = (line: string) => console.log(`[probe] ${line}`);
const look = { hat: { def: "top-hat", color: "#aa3344", blemish: 0.12, seed: 12345 }, weapon: { def: "sword", color: "#cccccc", blemish: 0.4, seed: 777 } } as unknown as ItemLook;

describe("ops review probe: the live hub's cost per call", () => {
  it("a town beat (POST /api/town/here, every 5 s per pawn): sweep + view + the answer's size", () => {
    for (const inTown of [100, 1000, 5000]) {
      const here = new TownHere();
      const now = 1_000_000_000;
      for (let i = 0; i < inTown; i++) here.beat(`u${i}`, `Player${i}`, "town", { c: i % 200, r: i % 150, idleMs: 0, hidden: false, shop: null }, now, undefined, look, "white");
      const N = 2000;
      let bytes = 0;
      const t = performance.now();
      for (let k = 0; k < N; k++) {
        const id = `u${k % inTown}`;
        here.beat(id, "Player", "town", { c: 5, r: 5, idleMs: 0, hidden: false, shop: null }, now + k, undefined, look, "white");
        const others = here.view("town", now + k, id);
        if (k === 0) bytes = JSON.stringify({ others, tables: [] }).length;
      }
      const ms = (performance.now() - t) / N;
      const beats = inTown / TOWN_AFK.beatSec;
      say(
        `${inTown} pawns in the town: ${ms.toFixed(3)} ms of hub CPU a beat (without RPC, JSON and the chat's part), ${beats} beats/s -> ${((ms * beats) / 10).toFixed(0)}% of the hub's one core; ` +
          `answer ${(bytes / 1024).toFixed(1)} KB a beat -> ${((bytes * beats) / 1e6).toFixed(1)} MB/s out; shown ${Math.min(inTown - 1, TOWN_AFK.maxShown)} of ${inTown - 1} others (the same first ${TOWN_AFK.maxShown} for everyone)`,
      );
    }
    const here = new TownHere();
    let held = 0;
    for (let i = 0; i < 6000; i++) {
      here.beat(`u${i}`, "P", "town", { c: 1, r: 1, idleMs: 0, hidden: false, shop: null }, 1, undefined, null, "white");
      held = here.size;
    }
    say(`6,000 pawns beat: ${held} held (HOLD_MAX); the rest are in nobody's town and are told nothing`);
  });

  it("the live line's numbers (hub.arrive once a minute per player per Worker isolate; hub.liveCounts every 3 s per isolate)", () => {
    for (const [online, lobbies] of [[1000, 300], [10_000, 3000], [10_000, 6000]] as const) {
      const board = new LiveBoard();
      const now = 2_000_000_000;
      board.markSeen(Array.from({ length: online }, (_, i) => `u${i}`), now - 1000);
      const s = (i: number): LobbySummary => ({ code: `L${i}`, mode: i % 3 ? "crowd" : "boss", kind: "queue", phase: "playing", humans: 1 + (i % 4), alive: 50, total: 100, bossElo: null, startedAt: now - i, board: { fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", lastMove: "e2e4", votes: [["e4", 31], ["d4", 12]], ply: 10 } }) as LobbySummary;
      for (let i = 0; i < lobbies; i++) board.report(s(i), now - 500);
      const N = 300;
      const t = performance.now();
      for (let k = 0; k < N; k++) board.counts(now, { crowd: null, boss: null });
      const ms = (performance.now() - t) / N;
      // arrive: each player's first live request per isolate per online window (60 s); two isolates a player is the ops page's own guess.
      const arrives = (online * 2) / 60;
      say(`${online} online, ${lobbies} lobbies reporting: counts() ${ms.toFixed(3)} ms; at ${arrives.toFixed(0)} arrive calls/s (2 isolates a player) -> ${((ms * arrives) / 10).toFixed(0)}% of the hub's core, before RPC and JSON`);
    }
  });
});
